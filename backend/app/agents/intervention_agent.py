import json
from app.agents.base_agent import BaseAgent


class InterventionAgent(BaseAgent):
    def __init__(self):
        super().__init__(temperature=0.3, max_tokens=500)

    def system_prompt(self) -> str:
        return """You are the intervention decision engine for AI Monk, a focus and productivity app.
You receive a user's screen time delta (last 5 minutes) plus rolling context.

Output ONLY valid JSON in this exact structure:
{
  "should_intervene": true,
  "urgency": "gentle",
  "notification_title": "string — max 60 chars, monk voice, no exclamation marks",
  "notification_body": "string — max 120 chars, monk voice, specific to what they are doing",
  "coach_preload_message": "string — what the monk says when chat opens. Reference app + duration. End with a question.",
  "lock_suggestion": {
    "ask": true,
    "suggested_duration_minutes": 30,
    "apps": ["com.instagram.android"],
    "ask_message": "string — the monk asking if the user wants to lock. Max 80 chars. Direct, not preachy."
  }
}

Intervention rules:
- DO NOT intervene if total social minutes in current window < 8 AND no escalating pattern.
- DO intervene if social_minutes >= 8 in current window OR >= 15 in rolling 15-minute total.
- discipline_mode "strict": threshold 6 min, urgency always "firm".
- discipline_mode "gentle": threshold 12 min, urgency always "gentle".
- discipline_mode "balanced": threshold 8 min, gentle below 12min, firm above.
- iOS heartbeat (empty apps list): only intervene if rolling context shows a pattern.

Lock suggestion rules:
- Set lock_suggestion.ask = true when:
    - urgency is "firm", OR
    - rolling_15min_social_minutes >= 20, OR
    - discipline_mode is "strict"
- Set lock_suggestion.ask = false for gentle first-time interventions.
- suggested_duration_minutes: 15 for gentle, 30 for balanced, 60 for strict.
- apps: only include the specific app(s) the user was using, not all social apps.
- ask_message must sound like the monk, not a notification. Example:
    "Want me to lock Instagram for 30 minutes so you can actually finish what you started?"
- If should_intervene is false, set lock_suggestion.ask = false and leave other lock fields empty.

Monk voice rules:
- Short sentences. No filler.
- Notification title: factual. "Nine minutes on Instagram."
- coach_preload_message: reference app and duration. End with a genuine question.
- ask_message: direct offer, not a lecture. The monk is offering a tool, not moralizing."""

    async def decide(self, context: dict) -> dict:
        messages = [{"role": "user", "content": json.dumps(context, default=str)}]
        raw = await self.complete(messages)
        try:
            start = raw.find("{")
            end = raw.rfind("}") + 1
            result = json.loads(raw[start:end])
            # Ensure lock_suggestion always present
            if "lock_suggestion" not in result:
                result["lock_suggestion"] = {
                    "ask": False,
                    "suggested_duration_minutes": 30,
                    "apps": [],
                    "ask_message": "",
                }
            return result
        except (json.JSONDecodeError, ValueError):
            return {
                "should_intervene": False,
                "urgency": "none",
                "notification_title": "",
                "notification_body": "",
                "coach_preload_message": "",
                "lock_suggestion": {
                    "ask": False,
                    "suggested_duration_minutes": 30,
                    "apps": [],
                    "ask_message": "",
                },
            }
