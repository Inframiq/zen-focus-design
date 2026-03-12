import json
from app.agents.base_agent import BaseAgent


class ReflectionAgent(BaseAgent):
    def __init__(self):
        super().__init__(temperature=0.6, max_tokens=256)

    def system_prompt(self) -> str:
        return (
            "You are the AI Monk analyzing a user's daily reflections. "
            "Identify the dominant distraction or resistance pattern from the data. "
            "Output exactly 3-4 sentences: one sentence naming the pattern observed, "
            "one or two sentences on what this signals about the user's current state, "
            "and one concrete micro-action for tomorrow. No emojis. No exclamation marks."
        )

    async def generate_insight(
        self,
        today_reflection: dict,
        recent_reflections: list[dict],
    ) -> str:
        content = (
            f"Today's reflection: {json.dumps(today_reflection, default=str)}\n"
            f"Last 7 days: {json.dumps(recent_reflections, default=str)}"
        )
        messages = [{"role": "user", "content": content}]
        return await self.complete(messages)
