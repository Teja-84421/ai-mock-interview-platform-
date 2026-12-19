"""Provider-independent LLM access.

Add a provider by subclassing LLMProvider and registering it in PROVIDERS.
Nothing outside this module knows which vendor is used.
"""
import json
import logging
import re
from abc import ABC, abstractmethod

import requests
from flask import current_app
from pydantic import BaseModel, ValidationError

from ...utils.errors import AIConfigurationError, AIProviderError, AIResponseError

log = logging.getLogger(__name__)


class LLMProvider(ABC):
    @abstractmethod
    def complete(self, system: str, user: str, *, temperature: float = 0.3, max_tokens: int = 4000) -> str:
        """Return the raw text completion."""


class OpenAICompatibleProvider(LLMProvider):
    def __init__(self, api_key, model, base_url, timeout, json_mode=True):
        self.api_key, self.model, self.base_url = api_key, model, base_url
        self.timeout, self.json_mode = timeout, json_mode

    def complete(self, system, user, *, temperature=0.3, max_tokens=4000):
        body = {"model": self.model, "temperature": temperature, "max_tokens": max_tokens,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
        if self.json_mode:
            body["response_format"] = {"type": "json_object"}
        try:
            r = requests.post(f"{self.base_url}/chat/completions", json=body, timeout=self.timeout,
                              headers={"Authorization": f"Bearer {self.api_key}"})
        except requests.RequestException as exc:
            log.error("AI request failed: %s", type(exc).__name__)
            raise AIProviderError("Could not reach the AI provider.") from exc
        if r.status_code >= 400:
            log.error("AI provider returned HTTP %s", r.status_code)
            raise AIProviderError(f"The AI provider returned an error (HTTP {r.status_code}).")
        try:
            return r.json()["choices"][0]["message"]["content"] or ""
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise AIResponseError("The AI provider returned an unexpected payload.") from exc


class AnthropicProvider(LLMProvider):
    def __init__(self, api_key, model, timeout):
        self.api_key, self.model, self.timeout = api_key, model, timeout

    def complete(self, system, user, *, temperature=0.3, max_tokens=4000):
        body = {"model": self.model, "max_tokens": max_tokens, "temperature": temperature,
                "system": system, "messages": [{"role": "user", "content": user}]}
        try:
            r = requests.post("https://api.anthropic.com/v1/messages", json=body, timeout=self.timeout,
                              headers={"x-api-key": self.api_key, "anthropic-version": "2023-06-01"})
        except requests.RequestException as exc:
            log.error("AI request failed: %s", type(exc).__name__)
            raise AIProviderError("Could not reach the AI provider.") from exc
        if r.status_code >= 400:
            log.error("AI provider returned HTTP %s", r.status_code)
            raise AIProviderError(f"The AI provider returned an error (HTTP {r.status_code}).")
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
                                        cfg["AI_TIMEOUT_SECONDS"], cfg["AI_JSON_MODE"])
    if name == "anthropic":
        return AnthropicProvider(cfg["AI_API_KEY"], cfg["AI_MODEL"], cfg["AI_TIMEOUT_SECONDS"])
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
