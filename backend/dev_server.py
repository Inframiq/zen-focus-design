"""
Minimal dev server — AI chat only, no DB/Redis/auth required.
Run: python3 dev_server.py
"""
import json
import sys
import os
from dotenv import load_dotenv

load_dotenv()
os.environ.setdefault("AI_PROVIDER", "anthropic")

# Patch CORS_ORIGINS before settings loads
os.environ.setdefault("CORS_ORIGINS", '["http://localhost:8080","http://localhost:3000"]')

sys.path.insert(0, os.path.dirname(__file__))

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Literal
import uvicorn
from datetime import datetime

app = FastAPI(title="AI Monk Dev Server")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str
    history: list[dict] = []  # [{"role": "user"|"ai", "text": "..."}]


@app.post("/ai/chat")
async def chat(body: ChatRequest, request: Request):
    from app.agents.coaching_agent import CoachingAgent

    agent = CoachingAgent()
    # Convert frontend history format → OpenAI/Anthropic format
    history = [
        {"role": "user" if m["role"] == "user" else "assistant", "content": m["text"]}
        for m in body.history
    ]

    async def generate():
        try:
            async for chunk in agent.stream_chat(history, body.message):
                yield f"data: {json.dumps({'chunk': chunk, 'done': False})}\n\n"
            yield f"data: {json.dumps({'chunk': '', 'done': True})}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e), 'done': True})}\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


class AppUsageDelta(BaseModel):
    package_name: str
    app_label: str
    foreground_minutes: float
    is_social: bool

class UsageReportRequest(BaseModel):
    platform: Literal["android", "ios"] = "android"
    reported_at: datetime = None
    window_minutes: int = 5
    discipline_mode: str = "balanced"
    apps: list[AppUsageDelta] = []

@app.post("/usage/report")
async def report_usage(body: UsageReportRequest):
    from app.agents.intervention_agent import InterventionAgent

    total_social = sum(a.foreground_minutes for a in body.apps if a.is_social)
    context = {
        "current_window": {
            "platform": body.platform,
            "window_minutes": body.window_minutes,
            "total_social_minutes": total_social,
            "apps": [a.model_dump() for a in body.apps],
        },
        "rolling_15min_social_minutes": total_social,  # simplified — no DB
        "discipline_mode": body.discipline_mode,
        "focus_minutes_today": 0,
    }
    agent = InterventionAgent()
    decision = await agent.decide(context)
    return {
        "report_id": "dev-test-id",
        "intervention": {
            "should_intervene": decision.get("should_intervene", False),
            "urgency": decision.get("urgency", "none"),
            "notification_title": decision.get("notification_title", ""),
            "notification_body": decision.get("notification_body", ""),
            "coach_preload_message": decision.get("coach_preload_message", ""),
            "conversation_id": None,
        }
    }


@app.get("/health")
async def health():
    return {"status": "ok", "model": "claude-sonnet-4-5"}


if __name__ == "__main__":
    print("AI Monk dev server starting on http://localhost:8001")
    uvicorn.run(app, host="0.0.0.0", port=8001, log_level="info")
