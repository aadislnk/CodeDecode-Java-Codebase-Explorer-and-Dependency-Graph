from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import dataclass

from app.config import settings
from app.rag.prompt import BuiltRagPrompt


class LlmClientError(RuntimeError):
    """Base error raised by LLM client adapters, carrying retry classification."""

    def __init__(self, message: str, *, retryable: bool = False) -> None:
        super().__init__(message)
        self.retryable = retryable


class LlmConfigurationError(LlmClientError):
    """Raised for missing or invalid LLM provider, model, or API key configuration."""

    def __init__(self, message: str) -> None:
        super().__init__(message, retryable=False)


class LlmAuthenticationError(LlmClientError):
    """Raised when the LLM provider rejects credentials or authorization."""

    def __init__(self, message: str) -> None:
        super().__init__(message, retryable=False)


class LlmRateLimitError(LlmClientError):
    """Raised when the LLM provider throttles requests due to rate limits."""

    def __init__(self, message: str) -> None:
        super().__init__(message, retryable=True)


class LlmTimeoutError(LlmClientError):
    """Raised when an LLM request times out or encounters a network error."""

    def __init__(self, message: str) -> None:
        super().__init__(message, retryable=True)


class LlmProviderError(LlmClientError):
    """Raised when the LLM provider returns an upstream error response."""


class LlmResponseError(LlmClientError):
    """Raised when the LLM provider returns an empty or invalid response."""

    def __init__(self, message: str) -> None:
        super().__init__(message, retryable=True)


@dataclass(frozen=True, slots=True)
class TokenUsage:
    """Normalized token usage counts reported by an LLM provider."""

    input_tokens: int | None = None
    output_tokens: int | None = None
    total_tokens: int | None = None


@dataclass(frozen=True, slots=True)
class LlmResponse:
    """Normalized response returned by any configured LLM provider."""

    answer: str
    provider: str
    model: str
    usage: TokenUsage | None = None


@dataclass(frozen=True, slots=True)
class LlmConfig:
    """Validated configuration passed to an LLM provider factory."""

    provider: str
    api_key: str
    model: str
    timeout_seconds: float
    max_output_tokens: int
    temperature: float


class LlmClient(ABC):
    """Provider-independent interface for generating grounded answers from BuiltRagPrompt."""

    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Return the normalized provider identifier."""

    @property
    @abstractmethod
    def model_name(self) -> str:
        """Return the configured model identifier."""

    @abstractmethod
    def generate(self, prompt: BuiltRagPrompt) -> LlmResponse:
        """Generate a normalized LlmResponse from a BuiltRagPrompt."""


ProviderFactory = Callable[[LlmConfig], LlmClient]

_PROVIDER_FACTORIES: dict[str, ProviderFactory] = {}


def register_llm_provider(provider_name: str, factory: ProviderFactory) -> None:
    """Register an LLM provider adapter factory under a normalized name."""
    normalized = provider_name.strip().lower()
    if not normalized:
        raise ValueError("provider_name must not be blank.")
    _PROVIDER_FACTORIES[normalized] = factory


def _ensure_builtin_providers_registered() -> None:
    if "gemini" not in _PROVIDER_FACTORIES:
        from app.rag.gemini_client import create_gemini_client

        register_llm_provider("gemini", create_gemini_client)


def create_llm_client(
    *,
    provider: str = settings.LLM_PROVIDER,
    api_key: str = settings.LLM_API_KEY,
    model: str = settings.LLM_MODEL,
    timeout_seconds: float = settings.LLM_TIMEOUT_SECONDS,
    max_output_tokens: int = settings.LLM_MAX_OUTPUT_TOKENS,
    temperature: float = settings.LLM_TEMPERATURE,
) -> LlmClient:
    """Instantiate a configured LlmClient using settings or explicit overrides."""
    _ensure_builtin_providers_registered()

    normalized_provider = provider.strip().lower() if isinstance(provider, str) else ""
    if not normalized_provider:
        raise LlmConfigurationError("LLM_PROVIDER must be configured.")

    factory = _PROVIDER_FACTORIES.get(normalized_provider)
    if factory is None:
        supported = ", ".join(sorted(_PROVIDER_FACTORIES)) or "none"
        raise LlmConfigurationError(
            f"Unsupported LLM_PROVIDER '{normalized_provider}'. Supported providers: {supported}."
        )

    resolved_key = api_key.strip() if isinstance(api_key, str) else ""
    if not resolved_key:
        raise LlmConfigurationError("LLM_API_KEY must be configured.")

    resolved_model = model.strip() if isinstance(model, str) else ""
    if not resolved_model:
        raise LlmConfigurationError("LLM_MODEL must be configured.")

    if timeout_seconds <= 0:
        raise LlmConfigurationError("LLM_TIMEOUT_SECONDS must be greater than zero.")
    if max_output_tokens <= 0:
        raise LlmConfigurationError("LLM_MAX_OUTPUT_TOKENS must be greater than zero.")
    if temperature < 0:
        raise LlmConfigurationError("LLM_TEMPERATURE must be non-negative.")

    return factory(
        LlmConfig(
            provider=normalized_provider,
            api_key=resolved_key,
            model=resolved_model,
            timeout_seconds=float(timeout_seconds),
            max_output_tokens=int(max_output_tokens),
            temperature=float(temperature),
        )
    )
