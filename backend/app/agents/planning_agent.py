import json
from app.agents.base_agent import BaseAgent


class PlanningAgent(BaseAgent):
    def __init__(self):
        super().__init__(temperature=0.4, max_tokens=768)

    def system_prompt(self) -> str:
        return (
            "You are the AI Monk planning a daily focus schedule. "
            "Apply progressive overload — do not suggest unrealistic jumps from baseline. "
            "Output ONLY valid JSON in this exact structure:\n"
            '{"focus_blocks": [{"time": "HH:MM", "duration": 25, "activity": "string"}], '
            '"habit_schedule": [{"habit": "string", "suggested_time": "HH:MM"}], '
            '"daily_intention": "string", '
            '"estimated_attention_score": 70}'
            "\nFor strict discipline mode, add accountability checkpoints in focus_blocks."
        )

    async def generate_plan(
        self,
        user_stats: dict,
        habits: list[str],
        discipline_mode: str,
    ) -> dict:
        content = (
            f"User stats (7-day): {json.dumps(user_stats, default=str)}\n"
            f"Active habits: {habits}\n"
            f"Discipline mode: {discipline_mode}"
        )
        messages = [{"role": "user", "content": content}]
        raw = await self.complete(messages)
        try:
            start = raw.find("{")
            end = raw.rfind("}") + 1
            return json.loads(raw[start:end])
        except (json.JSONDecodeError, ValueError):
            return {
                "focus_blocks": [{"time": "09:00", "duration": 25, "activity": "Deep work"}],
                "habit_schedule": [],
                "daily_intention": "Show up with full presence.",
                "estimated_attention_score": 60,
            }
