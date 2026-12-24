"""The one place that talks to the LLM. Agents depend on the LlmClient protocol, not on Anthropic,
so tests swap in a fake and the provider could change without touching the agents."""

from typing import Protocol, TypeVar

from anthropic import AsyncAnthropic
from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)


class LlmError(Exception):
    """The model call failed or returned nothing usable."""


class LlmClient(Protocol):
    model: str

    async def structured(self, *, system: str, prompt: str, output: type[T]) -> T: ...


class AnthropicClient:
    def __init__(self, api_key: str, model: str, max_tokens: int) -> None:
        self._client = AsyncAnthropic(api_key=api_key, timeout=80.0, max_retries=2)
        self.model = model
        self._max_tokens = max_tokens

    async def structured(self, *, system: str, prompt: str, output: type[T]) -> T:
        """Asks for an answer that must follow the output model's JSON schema (structured output),
        and returns it already validated as that model."""
        try:
            message = await self._client.messages.parse(
                model=self.model,
                max_tokens=self._max_tokens,
                system=system,
                messages=[{"role": "user", "content": prompt}],
                output_format=output,
            )
        except Exception as err:  # network, auth, rate limit, overloaded...
            raise LlmError(f"LLM request failed: {type(err).__name__}") from err

        if message.parsed_output is None:
            raise LlmError(f"LLM returned no parsable output (stop reason: {message.stop_reason})")
        return message.parsed_output
