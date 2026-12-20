from unittest.mock import MagicMock, patch

import pytest
import requests

from app.services.ai.provider import AnthropicProvider, OpenAICompatibleProvider, build_provider
from app.utils.errors import AIConfigurationError, AIProviderError, AIResponseError

CFG = {"AI_API_KEY": "k", "AI_MODEL": "m", "AI_PROVIDER": "openai_compatible", "AI_BASE_URL": "https://x.test/v1",
       "AI_TIMEOUT_SECONDS": 5, "AI_JSON_MODE": True}


def resp(status=200, body=None):
    r = MagicMock(status_code=status)
    r.json.return_value = body
    return r


def test_openai_compatible_request_shape_and_parsing():
    p = build_provider(CFG)
    assert isinstance(p, OpenAICompatibleProvider)
    with patch("app.services.ai.provider.requests.post", return_value=resp(200, {"choices": [{"message": {"content": "{}"}}]})) as post:
        assert p.complete("sys", "usr") == "{}"
    args, kwargs = post.call_args
    assert args[0] == "https://x.test/v1/chat/completions"
    assert kwargs["headers"]["Authorization"] == "Bearer k" and kwargs["json"]["model"] == "m"
    assert kwargs["json"]["response_format"] == {"type": "json_object"}


def test_anthropic_provider_parsing():
    p = build_provider({**CFG, "AI_PROVIDER": "anthropic"})
    assert isinstance(p, AnthropicProvider)
    with patch("app.services.ai.provider.requests.post", return_value=resp(200, {"content": [{"type": "text", "text": "hi"}]})) as post:
        assert p.complete("s", "u") == "hi"
    assert post.call_args.kwargs["headers"]["x-api-key"] == "k"


def test_provider_failures_become_safe_errors():
    p = build_provider(CFG)
    with patch("app.services.ai.provider.requests.post", side_effect=requests.Timeout()):
        with pytest.raises(AIProviderError):
            p.complete("s", "u")
    with patch("app.services.ai.provider.requests.post", return_value=resp(429, {})):
        with pytest.raises(AIProviderError) as e:
            p.complete("s", "u")
    assert "429" in e.value.message and "k" not in e.value.message.replace("HTTP", "")
    with patch("app.services.ai.provider.requests.post", return_value=resp(200, {"unexpected": 1})):
        with pytest.raises(AIResponseError):
            p.complete("s", "u")


def test_unknown_provider_and_missing_model():
    with pytest.raises(AIConfigurationError):
        build_provider({**CFG, "AI_PROVIDER": "nope"})
    with pytest.raises(AIConfigurationError):
        build_provider({**CFG, "AI_MODEL": ""})


def test_reasoning_effort_is_sent_only_when_configured():
    p = build_provider({**CFG, "AI_REASONING_EFFORT": "low"})
    with patch("app.services.ai.provider.requests.post", return_value=resp(200, {"choices": [{"message": {"content": "{}"}}]})) as post:
        p.complete("s", "u")
    assert post.call_args.kwargs["json"]["reasoning_effort"] == "low"
    q = build_provider(CFG)
    with patch("app.services.ai.provider.requests.post", return_value=resp(200, {"choices": [{"message": {"content": "{}"}}]})) as post:
        q.complete("s", "u")
    assert "reasoning_effort" not in post.call_args.kwargs["json"]


def test_retries_temporary_errors_then_succeeds():
    p = build_provider({**CFG, "AI_MAX_RETRIES": 2})
    ok = resp(200, {"choices": [{"message": {"content": "done"}}]})
    with patch("app.services.ai.provider.time.sleep") as sleep, \
         patch("app.services.ai.provider.requests.post", side_effect=[resp(503, {}), resp(429, {}), ok]) as post:
        assert p.complete("s", "u") == "done"
    assert post.call_count == 3 and sleep.call_count == 2


def test_gives_up_after_retries_and_never_retries_auth_errors():
    p = build_provider({**CFG, "AI_MAX_RETRIES": 1})
    with patch("app.services.ai.provider.time.sleep"), \
         patch("app.services.ai.provider.requests.post", return_value=resp(503, {})) as post:
        with pytest.raises(AIProviderError):
            p.complete("s", "u")
    assert post.call_count == 2
    with patch("app.services.ai.provider.time.sleep") as sleep, \
         patch("app.services.ai.provider.requests.post", return_value=resp(401, {})) as post:
        with pytest.raises(AIProviderError) as e:
            p.complete("s", "u")
    assert post.call_count == 1 and sleep.call_count == 0 and "401" in e.value.message


def test_timeouts_are_not_retried():
    p = build_provider({**CFG, "AI_MAX_RETRIES": 3})
    with patch("app.services.ai.provider.time.sleep"), \
         patch("app.services.ai.provider.requests.post", side_effect=requests.Timeout()) as post:
        with pytest.raises(AIProviderError):
            p.complete("s", "u")
    assert post.call_count == 1


def test_retry_after_header_is_honoured_and_capped():
    p = build_provider({**CFG, "AI_MAX_RETRIES": 2})
    slow = MagicMock(status_code=429, headers={"Retry-After": "7"})
    way_too_long = MagicMock(status_code=429, headers={"Retry-After": "600"})
    ok = resp(200, {"choices": [{"message": {"content": "done"}}]})
    with patch("app.services.ai.provider.time.sleep") as sleep, \
         patch("app.services.ai.provider.requests.post", side_effect=[slow, way_too_long, ok]):
        assert p.complete("s", "u") == "done"
    assert [c.args[0] for c in sleep.call_args_list] == [7.0, 20.0]
