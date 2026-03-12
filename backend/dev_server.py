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
    lock_raw = decision.get("lock_suggestion", {})
    return {
        "report_id": "dev-test-id",
        "intervention": {
            "should_intervene": decision.get("should_intervene", False),
            "urgency": decision.get("urgency", "none"),
            "notification_title": decision.get("notification_title", ""),
            "notification_body": decision.get("notification_body", ""),
            "coach_preload_message": decision.get("coach_preload_message", ""),
            "conversation_id": None,
            "lock_suggestion": {
                "ask": lock_raw.get("ask", False),
                "suggested_duration_minutes": lock_raw.get("suggested_duration_minutes", 30),
                "apps": lock_raw.get("apps", []),
                "ask_message": lock_raw.get("ask_message", ""),
            },
        }
    }


# ── Focus Lock endpoints (in-memory for dev) ──────────────────────────────────

_dev_lock: dict | None = None

class LockRequest(BaseModel):
    apps: list[str] = ["com.instagram.android"]
    duration_minutes: int = 30

class UnlockRequest(BaseModel):
    reason: str | None = None

@app.post("/focus/lock", status_code=201)
async def create_lock(body: LockRequest):
    global _dev_lock
    from datetime import timedelta
    now = datetime.utcnow()
    _dev_lock = {
        "id": "dev-lock-id",
        "locked_apps": body.apps,
        "duration_minutes": body.duration_minutes,
        "started_at": now.isoformat(),
        "ends_at": (now + timedelta(minutes=body.duration_minutes)).isoformat(),
        "is_active": True,
        "time_remaining_seconds": body.duration_minutes * 60,
        "unlocked_early": False,
        "unlock_reason": None,
    }
    return _dev_lock

@app.get("/focus/lock/active")
async def get_active_lock():
    if _dev_lock is None:
        return None
    from datetime import datetime as dt
    ends = dt.fromisoformat(_dev_lock["ends_at"])
    remaining = max(0, int((ends - dt.utcnow()).total_seconds()))
    _dev_lock["time_remaining_seconds"] = remaining
    _dev_lock["is_active"] = remaining > 0
    return _dev_lock if remaining > 0 else None

@app.delete("/focus/lock/active")
async def unlock_early(body: UnlockRequest):
    global _dev_lock
    if _dev_lock:
        _dev_lock["unlocked_early"] = True
        _dev_lock["unlock_reason"] = body.reason
        _dev_lock["is_active"] = False
    return _dev_lock


@app.get("/health")
async def health():
    return {"status": "ok", "model": "claude-sonnet-4-5"}


if __name__ == "__main__":
    print("AI Monk dev server starting on http://localhost:8001")
    uvicorn.run(app, host="0.0.0.0", port=8001, log_level="info")
