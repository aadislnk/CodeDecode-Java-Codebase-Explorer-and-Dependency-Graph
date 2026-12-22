from typing import TYPE_CHECKING, Any

from app.rag.llm_client import (
    LlmAuthenticationError,
    LlmClient,
    LlmConfig,
    LlmConfigurationError,
    LlmProviderError,
    LlmRateLimitError,
    LlmResponse,
    LlmResponseError,
    LlmTimeoutError,
    TokenUsage,
)
from app.rag.prompt import BuiltRagPrompt

if TYPE_CHECKING:
    from google import genai
    from google.genai import errors as genai_errors
    from google.genai import types
else:
    try:
        from google import genai
        from google.genai import errors as genai_errors
        from google.genai import types
    except ImportError as exc:  # pragma: no cover - handled at initialization
        genai = None
        genai_errors = None
        types = None
        _IMPORT_ERROR: ImportError | None = exc
    else:
        _IMPORT_ERROR = None

if TYPE_CHECKING:
    _IMPORT_ERROR: ImportError | None = None


class GeminiLlmClient(LlmClient):
    """Google Gemini adapter using the official google-genai Python SDK."""

    def __init__(self, config: LlmConfig, *, client: Any = None) -> None:
        if _IMPORT_ERROR is not None:
            raise LlmConfigurationError(
                "The 'google-genai' dependency is not installed."
            ) from _IMPORT_ERROR

        self._config = config
        if client is not None:
            self._client = client
        else:
            timeout_ms = max(1000, int(config.timeout_seconds * 1000))
            self._client = genai.Client(
                api_key=config.api_key,
                http_options=types.HttpOptions(timeout=timeout_ms),
            )

    @property
    def provider_name(self) -> str:
        """Return 'gemini'."""
        return "gemini"

    @property
    def model_name(self) -> str:
        """Return the configured Gemini model identifier."""
        return self._config.model

    def generate(self, prompt: BuiltRagPrompt) -> LlmResponse:
        """Call Gemini generate_content and normalize the response."""
        if not isinstance(prompt, BuiltRagPrompt):
            raise ValueError("prompt must be a BuiltRagPrompt instance.")

        gen_config = types.GenerateContentConfig(
            system_instruction=prompt.system_prompt,
            max_output_tokens=self._config.max_output_tokens,
            temperature=self._config.temperature,
        )

        try:
            raw_response = self._client.models.generate_content(
                model=self._config.model,
                contents=prompt.user_prompt,
                config=gen_config,
            )
        except TimeoutError as exc:
            raise LlmTimeoutError("Gemini request timed out.") from exc
        except OSError as exc:
            raise LlmTimeoutError(f"Network error calling Gemini: {type(exc).__name__}") from exc
        except Exception as exc:
            if genai_errors is not None and isinstance(exc, genai_errors.APIError):
                raise _map_api_error(exc) from exc
            raise LlmProviderError(
                f"Gemini request failed: {type(exc).__name__}",
                retryable=True,
            ) from exc

        answer_text = getattr(raw_response, "text", None)
        if not isinstance(answer_text, str) or not answer_text.strip():
            raise LlmResponseError("Gemini returned an empty answer.")

        return LlmResponse(
            answer=answer_text.strip(),
            provider=self.provider_name,
            model=self._config.model,
            usage=_extract_usage(raw_response),
        )


def _map_api_error(exc: Any) -> Exception:
    status_code = getattr(exc, "code", None)
    if status_code in (401, 403):
        return LlmAuthenticationError(f"Gemini authentication failed (status {status_code}).")
    if status_code == 429:
        return LlmRateLimitError("Gemini API rate limit exceeded.")
    if status_code in (408, 504):
        return LlmTimeoutError(f"Gemini request timed out (status {status_code}).")
    if isinstance(status_code, int) and status_code >= 500:
        return LlmProviderError(
            f"Gemini upstream server error (status {status_code}).",
            retryable=True,
        )
    return LlmProviderError(
        f"Gemini rejected the request (status {status_code}).",
        retryable=False,
    )


def _extract_usage(raw_response: Any) -> TokenUsage | None:
    usage_meta = getattr(raw_response, "usage_metadata", None)
    if usage_meta is None:
        return None
    input_tokens = getattr(usage_meta, "prompt_token_count", None)
    output_tokens = getattr(usage_meta, "candidates_token_count", None)
    total_tokens = getattr(usage_meta, "total_token_count", None)
    if input_tokens is None and output_tokens is None and total_tokens is None:
        return None
    return TokenUsage(
        input_tokens=int(input_tokens) if input_tokens is not None else None,
        output_tokens=int(output_tokens) if output_tokens is not None else None,
        total_tokens=int(total_tokens) if total_tokens is not None else None,
    )


def create_gemini_client(config: LlmConfig) -> GeminiLlmClient:
    """Factory function creating a GeminiLlmClient from LlmConfig."""
    return GeminiLlmClient(config)
