"""
Test the intervention pipeline directly — no Flutter, no DB, no Redis needed.
Run: python3 test_intervention_live.py
"""
import asyncio
import os
import sys
import json
from dotenv import load_dotenv

load_dotenv()
os.environ.setdefault("CORS_ORIGINS", '["http://localhost:8080"]')
sys.path.insert(0, os.path.dirname(__file__))

from app.agents.intervention_agent import InterventionAgent

# ── Simulate different usage scenarios ───────────────────────────────────────

SCENARIOS = [
    {
        "name": "9 min Instagram — should intervene",
        "context": {
            "current_window": {
                "platform": "android",
                "window_minutes": 5,
                "total_social_minutes": 9.3,
                "apps": [
                    {"package_name": "com.instagram.android", "app_label": "Instagram",
                     "foreground_minutes": 9.3, "is_social": True},
                ],
            },
            "rolling_15min_social_minutes": 14.2,
            "discipline_mode": "balanced",
            "focus_minutes_today": 25,
        },
    },
    {
        "name": "2 min Instagram — should NOT intervene",
        "context": {
            "current_window": {
                "platform": "android",
                "window_minutes": 5,
                "total_social_minutes": 2.1,
                "apps": [
                    {"package_name": "com.instagram.android", "app_label": "Instagram",
                     "foreground_minutes": 2.1, "is_social": True},
                ],
            },
            "rolling_15min_social_minutes": 3.5,
            "discipline_mode": "balanced",
            "focus_minutes_today": 60,
        },
    },
    {
        "name": "Strict mode — 7 min TikTok (above 6-min strict threshold)",
        "context": {
            "current_window": {
                "platform": "android",
                "window_minutes": 5,
                "total_social_minutes": 7.0,
                "apps": [
                    {"package_name": "com.zhiliaoapp.musically", "app_label": "TikTok",
                     "foreground_minutes": 7.0, "is_social": True},
                ],
            },
            "rolling_15min_social_minutes": 10.0,
            "discipline_mode": "strict",
            "focus_minutes_today": 0,
        },
    },
    {
        "name": "Gentle mode — 11 min YouTube (below 12-min gentle threshold)",
        "context": {
            "current_window": {
                "platform": "android",
                "window_minutes": 5,
                "total_social_minutes": 11.0,
                "apps": [
                    {"package_name": "com.google.android.youtube", "app_label": "YouTube",
                     "foreground_minutes": 11.0, "is_social": True},
                ],
            },
            "rolling_15min_social_minutes": 13.0,
            "discipline_mode": "gentle",
            "focus_minutes_today": 15,
        },
    },
    {
        "name": "iOS heartbeat (empty apps) — should NOT intervene",
        "context": {
            "current_window": {
                "platform": "ios",
                "window_minutes": 5,
                "total_social_minutes": 0,
                "apps": [],
            },
            "rolling_15min_social_minutes": 2.0,
            "discipline_mode": "balanced",
            "focus_minutes_today": 0,
        },
    },
]


async def run_scenario(agent: InterventionAgent, scenario: dict):
    name = scenario["name"]
    context = scenario["context"]

    print(f"\n{'─'*55}")
    print(f"  Scenario: {name}")
    print(f"{'─'*55}")

    decision = await agent.decide(context)

    intervene = decision.get("should_intervene", False)
    urgency   = decision.get("urgency", "none")

    status = "✅ INTERVENE" if intervene else "⏭  skip"
    print(f"  Decision  : {status}  [{urgency}]")

    if intervene:
        print(f"  Title     : {decision.get('notification_title', '')}")
        print(f"  Body      : {decision.get('notification_body', '')}")
        print(f"  Coach msg : {decision.get('coach_preload_message', '')}")


async def main():
    print("=" * 55)
    print("  AI Monk — Intervention Agent Live Tests")
    print("=" * 55)

    agent = InterventionAgent()

    for scenario in SCENARIOS:
        await run_scenario(agent, scenario)

    print(f"\n{'='*55}")
    print("  All scenarios tested.")


asyncio.run(main())
