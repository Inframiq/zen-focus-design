import json
from app.agents.base_agent import BaseAgent


class BehaviorAnalysisAgent(BaseAgent):
    def __init__(self):
        super().__init__(temperature=0.2, max_tokens=512)

    def system_prompt(self) -> str:
        return (
            "You are a behavioral data analyst for a focus and productivity app. "
            "Analyze the provided 7-day user statistics and output ONLY valid JSON. "
            "Output ONLY valid JSON in this exact structure:\n"
            '{"focus_trend": "improving|declining|stable", '
            '"habit_consistency": "high|medium|low", '
            '"primary_distraction_pattern": "string", '
            '"strengths": ["string"], '
            '"areas_for_improvement": ["string"], '
            '"recommended_session_duration": 25, '
            '"momentum_score": 0.0, '
            '"coaching_tone": "encouraging|firm|gentle"}'
        )

    async def analyze(self, stats: dict) -> dict:
        messages = [
            {"role": "user", "content": f"Analyze this user's 7-day behavior data:\n{json.dumps(stats, default=str)}"}
        ]
        raw = await self.complete(messages)
        try:
            # Extract JSON even if model adds surrounding text
            start = raw.find("{")
            end = raw.rfind("}") + 1
            return json.loads(raw[start:end])
        except (json.JSONDecodeError, ValueError):
            return {
                "focus_trend": "stable",
                "habit_consistency": "medium",
                "primary_distraction_pattern": "unknown",
                "strengths": [],
                "areas_for_improvement": [],
                "recommended_session_duration": 25,
                "momentum_score": 0.5,
                "coaching_tone": "encouraging",
            }
