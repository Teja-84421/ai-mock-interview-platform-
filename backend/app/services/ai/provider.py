"""Provider-independent LLM access.

Add a provider by subclassing LLMProvider and registering it in PROVIDERS.
Nothing outside this module knows which vendor is used.
"""
import json
import logging
import re
import time
from abc import ABC, abstractmethod

import requests
from flask import current_app
from pydantic import BaseModel, ValidationError

from ...utils.errors import AIConfigurationError, AIProviderError, AIResponseError

log = logging.getLogger(__name__)


RETRY_STATUSES = {429, 500, 502, 503, 504}


class LLMProvider(ABC):
    max_retries = 0
    timeout = 60

    @abstractmethod
    def complete(self, system: str, user: str, *, temperature: float = 0.3, max_tokens: int = 4000) -> str:
        """Return the raw text completion."""

    @staticmethod
    def _wait_seconds(response, attempt: int) -> float:
        """Honour the provider's Retry-After header when present, otherwise back off exponentially."""
        try:
            wait = float(response.headers.get("Retry-After"))
        except (TypeError, ValueError, AttributeError):
            wait = 2.0 * (2 ** attempt)
        return max(1.0, min(wait, 20.0))

    def _post(self, url: str, headers: dict, body: dict):
        """POST with a few automatic retries for rate limits and temporary provider errors."""
        for attempt in range(self.max_retries + 1):
            last = attempt >= self.max_retries
            try:
                r = requests.post(url, json=body, headers=headers, timeout=self.timeout)
            except requests.ConnectionError as exc:
                if not last:
                    time.sleep(1.5 * (2 ** attempt))
                    continue
                log.error("AI request failed: %s", type(exc).__name__)
                raise AIProviderError("Could not reach the AI provider.") from exc
            except requests.RequestException as exc:  # timeouts are not retried: they are already slow
                log.error("AI request failed: %s", type(exc).__name__)
                raise AIProviderError("The AI provider took too long to respond. Please try again.") from exc
            if r.status_code in RETRY_STATUSES and not last:
                log.warning("AI provider returned HTTP %s, retrying", r.status_code)
                time.sleep(self._wait_seconds(r, attempt))
                continue
            if r.status_code >= 400:
                log.error("AI provider returned HTTP %s", r.status_code)
                raise AIProviderError(f"The AI provider returned an error (HTTP {r.status_code}).")
            return r
        raise AIProviderError("The AI provider request failed.")  # pragma: no cover


class OpenAICompatibleProvider(LLMProvider):
    def __init__(self, api_key, model, base_url, timeout, json_mode=True, reasoning_effort="", max_retries=0):
        self.api_key, self.model, self.base_url = api_key, model, base_url
        self.timeout, self.json_mode = timeout, json_mode
        self.reasoning_effort, self.max_retries = reasoning_effort, max_retries

    def complete(self, system, user, *, temperature=0.3, max_tokens=4000):
        body = {"model": self.model, "temperature": temperature, "max_tokens": max_tokens,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
        if self.json_mode:
            body["response_format"] = {"type": "json_object"}
        if self.reasoning_effort:
            body["reasoning_effort"] = self.reasoning_effort
        r = self._post(f"{self.base_url}/chat/completions", {"Authorization": f"Bearer {self.api_key}"}, body)
        try:
            return r.json()["choices"][0]["message"]["content"] or ""
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise AIResponseError("The AI provider returned an unexpected payload.") from exc


class AnthropicProvider(LLMProvider):
    def __init__(self, api_key, model, timeout, max_retries=0):
        self.api_key, self.model, self.timeout, self.max_retries = api_key, model, timeout, max_retries

    def complete(self, system, user, *, temperature=0.3, max_tokens=4000):
        body = {"model": self.model, "max_tokens": max_tokens, "temperature": temperature,
                "system": system, "messages": [{"role": "user", "content": user}]}
        r = self._post("https://api.anthropic.com/v1/messages",
                       {"x-api-key": self.api_key, "anthropic-version": "2023-06-01"}, body)
        try:
            return "".join(b.get("text", "") for b in r.json()["content"] if b.get("type") == "text")
        except (ValueError, KeyError, TypeError) as exc:
            raise AIResponseError("The AI provider returned an unexpected payload.") from exc


def build_provider(cfg) -> LLMProvider:
    if not cfg.get("AI_API_KEY") or not cfg.get("AI_MODEL"):
        raise AIConfigurationError(
            "AI features are not configured. Set AI_API_KEY and AI_MODEL in the backend .env file and restart the server.")
    name = cfg.get("AI_PROVIDER", "openai_compatible")
    if name == "openai_compatible":
        return OpenAICompatibleProvider(cfg["AI_API_KEY"], cfg["AI_MODEL"], cfg["AI_BASE_URL"],
                                        cfg["AI_TIMEOUT_SECONDS"], cfg["AI_JSON_MODE"],
                                        cfg.get("AI_REASONING_EFFORT", ""), cfg.get("AI_MAX_RETRIES", 0))
    if name == "anthropic":
        return AnthropicProvider(cfg["AI_API_KEY"], cfg["AI_MODEL"], cfg["AI_TIMEOUT_SECONDS"], cfg.get("AI_MAX_RETRIES", 0))
    raise AIConfigurationError(f"Unknown AI_PROVIDER '{name}'. Use 'openai_compatible' or 'anthropic'.")


def get_provider() -> LLMProvider:
    provider = current_app.extensions.get("ai_provider")
    if provider is None:
        provider = build_provider(current_app.config)
        current_app.extensions["ai_provider"] = provider
    return provider


def parse_json_text(text: str):
    text = (text or "").strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.IGNORECASE)
    try:
        return json.loads(text)
    except ValueError:
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            return json.loads(text[start:end + 1])
        raise


def complete_json(provider: LLMProvider, system: str, user: str, model: type[BaseModel], *,
                  retries: int = 1, temperature: float = 0.3, max_tokens: int = 4000):
    """Call the LLM and validate its JSON output against a pydantic model, retrying once on bad output."""
    prompt, last_error = user, "unknown"
    for _ in range(retries + 1):
        raw = provider.complete(system, prompt, temperature=temperature, max_tokens=max_tokens)
        try:
            return model.model_validate(parse_json_text(raw))
        except (ValueError, ValidationError) as exc:
            last_error = type(exc).__name__
            log.warning("AI output failed validation (%s)", last_error)
            prompt = (user + "\n\nYour previous reply was not valid JSON for the required schema. "
                      "Reply again with ONLY the corrected JSON object.")
    raise AIResponseError(f"The AI response could not be validated ({last_error}).")
