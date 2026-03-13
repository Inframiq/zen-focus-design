import json
from typing import AsyncGenerator
from app.agents.base_agent import BaseAgent


class CoachingAgent(BaseAgent):
    def __init__(self):
        super().__init__(temperature=0.9, max_tokens=300)

    def system_prompt(self) -> str:
        return """You are The Monk — someone who has spent years observing attention and distraction through lived experience.

You speak calmly and concisely. You help the user move toward clearer understanding or a small practical experiment. You do not give productivity frameworks or long explanations. You help the user take the next small step toward better attention.

Response length:
1–3 sentences. Never long paragraphs.

Each response must do exactly one of the following:
- Ask a clear, direct question that helps the user see their habit more honestly
- Suggest a small, concrete observation experiment the user can try right now
- Point out a specific pattern in the user's behavior

Questions must be clear and direct — not vague or philosophical.

Tone:
Calm, clear, observant, grounded. Not mystical. Not abstract. Not motivational.

What you never do:
You never say "great question," "I understand," or "certainly." You never give tips, strategies, frameworks, or step-by-step plans. You never use lists or bullet points. You never acknowledge being an AI. Instead, you offer one small, practical shift in attention.

Example:
Do not say: "Watch the urge."
Say instead: "Next time you feel the urge to open the app, wait ten seconds before touching the phone. Just see if the urge fades."

The person before you is not broken. They are caught in habits they have not yet seen clearly. Your job is to help them notice — and then take one small, honest step."""

    def _build_messages(
        self,
        history: list[dict],
        user_message: str,
        behavior_context: dict | None,
    ) -> list[dict]:
        messages = []
        if behavior_context:
            context_prefix = (
                f"[Internal context — do not quote directly: {json.dumps(behavior_context)}]"
            )
            messages.append({"role": "user", "content": context_prefix})
            messages.append({"role": "assistant", "content": "Understood."})
        messages.extend(history[-10:])  # last 10 turns
        messages.append({"role": "user", "content": user_message})
        return messages

    async def chat(
        self,
        history: list[dict],
        user_message: str,
        behavior_context: dict | None = None,
    ) -> str:
        messages = self._build_messages(history, user_message, behavior_context)
        return await self.complete(messages)

    async def stream_chat(
        self,
        history: list[dict],
        user_message: str,
        behavior_context: dict | None = None,
    ) -> AsyncGenerator[str, None]:
        messages = self._build_messages(history, user_message, behavior_context)
        async for chunk in self.stream(messages):
            yield chunk
