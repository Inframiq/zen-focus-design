from abc import ABC, abstractmethod
from typing import AsyncGenerator
from app.core.config import settings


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
            self._client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
            self._model = "claude-sonnet-4-5"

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
            temperature=self.temperature,
            max_tokens=self.max_tokens,
        )
        return response.content[0].text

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
                temperature=self.temperature,
                max_tokens=self.max_tokens,
            ) as stream:
                async for text in stream.text_stream:
                    yield text
