from abc import ABC, abstractmethod
from typing import AsyncGenerator
from app.core.config import settings


# Claude thinks before it answers, and that counts towards max_tokens. Without room
# for it, a short limit would cut the reply off before it starts.
THINKING_ROOM = 4000

# The phone stops waiting after 45 s, so don't keep paying for a reply nobody reads.
CLAUDE_LIMITS = {"timeout": 40.0, "max_retries": 1}


class BaseAgent(ABC):
    """Abstract base supporting OpenAI and Anthropic backends."""

    def __init__(self, temperature: float = 0.7, max_tokens: int = 1024):
        self.temperature = temperature
        self.max_tokens = max_tokens
        self.provider = settings.AI_PROVIDER

        if self.provider == "openai":
            from openai import AsyncOpenAI
            self._client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            self._model = "gpt-4o"
        else:
            from anthropic import AsyncAnthropic
            self._client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY, **CLAUDE_LIMITS)
            self._model = "claude-sonnet-5-6"

    @abstractmethod
    def system_prompt(self) -> str:
        pass

    async def complete(self, messages: list[dict]) -> str:
        if self.provider == "openai":
            response = await self._client.chat.completions.create(
                model=self._model,
                messages=[{"role": "system", "content": self.system_prompt()}, *messages],
                temperature=self.temperature,
                max_tokens=self.max_tokens,
            )
            return response.choices[0].message.content

        # Anthropic
        response = await self._client.messages.create(
            model=self._model,
            system=self.system_prompt(),
            messages=messages,
            **self._claude_options(),
        )
        text = "".join(block.text for block in response.content if block.type == "text")
        if not text:
            raise RuntimeError(f"Claude gave no reply (stop reason: {response.stop_reason})")
        return text

    def _claude_options(self) -> dict:
        # No temperature: current Claude models reject it
        return {
            "max_tokens": self.max_tokens + THINKING_ROOM,
            "extra_body": {"output_config": {"effort": "low"}},
        }

    async def stream(self, messages: list[dict]) -> AsyncGenerator[str, None]:
        if self.provider == "openai":
            async with self._client.chat.completions.stream(
                model=self._model,
                messages=[{"role": "system", "content": self.system_prompt()}, *messages],
                temperature=self.temperature,
                max_tokens=self.max_tokens,
            ) as stream:
                async for chunk in stream:
                    delta = chunk.choices[0].delta.content
                    if delta:
                        yield delta
        else:
            async with self._client.messages.stream(
                model=self._model,
                system=self.system_prompt(),
                messages=messages,
                **self._claude_options(),
            ) as stream:
                async for text in stream.text_stream:
                    yield text
