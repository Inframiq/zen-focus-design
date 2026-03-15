"""
Minimal dev server — AI chat only, no DB/Redis/auth required.
Run: python3 dev_server.py
"""
import json
import sys
import os
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
os.environ.setdefault("AI_PROVIDER", "anthropic")

# Patch CORS_ORIGINS before settings loads
os.environ.setdefault("CORS_ORIGINS", '["http://localhost:8080","http://localhost:3000"]')

sys.path.insert(0, os.path.dirname(__file__))

from fastapi import FastAPI, Request, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from starlette.middleware.base import BaseHTTPMiddleware
from pydantic import BaseModel
from typing import Literal
import uvicorn
from datetime import datetime

app = FastAPI(title="AI Monk Dev Server", docs_url=None, redoc_url=None)

# ── Security headers ───────────────────────────────────────────────────────────
class _SecurityHeaders(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        return response

app.add_middleware(_SecurityHeaders)

_ALLOWED_ORIGINS = [
    "http://localhost:8080",
    "http://localhost:8081",
    "http://localhost:3000",
    "http://localhost:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


class ChatRequest(BaseModel):
    message: str
    history: list[dict] = []  # [{"role": "user"|"ai", "text": "..."}]


@app.post("/ai/chat")
async def chat(body: ChatRequest, authorization: str = Header(...)):
    from app.agents.coaching_agent import CoachingAgent
    # Validate token — raises 401 if invalid
    await _decode_user_id(authorization)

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
async def report_usage(body: UsageReportRequest, authorization: str = Header(...)):
    await _decode_user_id(authorization)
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
async def create_lock(body: LockRequest, authorization: str = Header(...)):
    await _decode_user_id(authorization)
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
async def get_active_lock(authorization: str = Header(...)):
    await _decode_user_id(authorization)
    if _dev_lock is None:
        return None
    from datetime import datetime as dt
    ends = dt.fromisoformat(_dev_lock["ends_at"])
    remaining = max(0, int((ends - dt.utcnow()).total_seconds()))
    _dev_lock["time_remaining_seconds"] = remaining
    _dev_lock["is_active"] = remaining > 0
    return _dev_lock if remaining > 0 else None

@app.delete("/focus/lock/active")
async def unlock_early(body: UnlockRequest, authorization: str = Header(...)):
    await _decode_user_id(authorization)
    global _dev_lock
    if _dev_lock:
        _dev_lock["unlocked_early"] = True
        _dev_lock["unlock_reason"] = body.reason
        _dev_lock["is_active"] = False
    return _dev_lock


class UnlockValidationRequest(BaseModel):
    reason: str
    locked_apps: list[str] = []
    minutes_elapsed: int = 0
    duration_minutes: int = 0


@app.post("/focus/lock/validate-unlock")
async def validate_unlock(body: UnlockValidationRequest, authorization: str = Header(...)):
    """Ask Claude if the user's reason justifies unlocking early."""
    import re
    await _decode_user_id(authorization)
    import anthropic as _anthropic

    apps_str = ", ".join(body.locked_apps) if body.locked_apps else "distracting apps"
    elapsed_str = f"{body.minutes_elapsed} minute{'s' if body.minutes_elapsed != 1 else ''}" if body.minutes_elapsed else "a short while"
    total_str = f"{body.duration_minutes} minute{'s' if body.duration_minutes != 1 else ''}"

    client = _anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY", ""))
    msg = client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=200,
        system="""You are a calm, discerning monk who helps users guard their focus.
A user voluntarily locked distracting apps and now wants to unlock early.

APPROVE if the reason shows: genuine emergency, urgent work or study need, family/health situation, legitimate learning purpose, or clear self-awareness about the need.

DECLINE if the reason shows: boredom, habit, vague curiosity, FOMO, no real reason, "just quickly", or minimal reflection.

Respond ONLY with valid JSON in this exact format:
{"approved": true, "message": "your warm 1-2 sentence response"}
or
{"approved": false, "message": "your warm 1-2 sentence response"}

Be compassionate but honest. If declining, gently remind them why they set the lock.""",
        messages=[{
            "role": "user",
            "content": (
                f"The user locked {apps_str} for {total_str}. "
                f"They have been locked for {elapsed_str} and want to unlock early.\n\n"
                f"Their reason: \"{body.reason}\""
            ),
        }],
    )

    text = msg.content[0].text.strip()
    try:
        match = re.search(r'\{[^}]+\}', text, re.DOTALL)
        if match:
            result = json.loads(match.group())
            return {
                "approved": bool(result.get("approved", False)),
                "message": str(result.get("message", "")),
            }
    except Exception:
        pass
    return {
        "approved": False,
        "message": "You set this lock with a reason. Sit with the discomfort a little longer — it will pass.",
    }


class SaveSessionRequest(BaseModel):
    planned_duration: int   # seconds
    actual_duration: int    # seconds
    distraction_count: int = 0

@app.post("/focus/sessions", status_code=201)
async def save_session(body: SaveSessionRequest, authorization: str = Header(...)):
    user_id = await _decode_user_id(authorization)
    from datetime import datetime, timezone, timedelta
    today = datetime.now(timezone.utc).date().isoformat()
    headers = {**_service_headers(), "Content-Type": "application/json", "Prefer": "return=representation"}

    async with httpx.AsyncClient() as client:
        # 1. Insert focus session (status uses quoted value per schema constraint)
        session_data = {
            "user_id": user_id,
            "planned_duration": body.planned_duration,
            "actual_duration": body.actual_duration,
            "distraction_count": body.distraction_count,
            "status": '"completed"',
        }
        await client.post(f"{_REST}/focus_sessions", headers=headers, json=session_data)

        # 2. Count all completed sessions today for score calculation
        sr = await client.get(
            f"{_REST}/focus_sessions?user_id=eq.{user_id}&status=eq.%22completed%22"
            f"&started_at=gte.{today}T00:00:00Z&select=actual_duration,distraction_count",
            headers=headers)
        today_sessions = sr.json() if sr.status_code == 200 else []

        focus_minutes = sum((s.get("actual_duration") or 0) for s in today_sessions) // 60
        distractions = sum((s.get("distraction_count") or 0) for s in today_sessions)

        # 3. Habits done today
        hlr = await client.get(
            f"{_REST}/habit_logs?user_id=eq.{user_id}&completed_at=gte.{today}T00:00:00Z&select=id",
            headers=headers)
        habits_today = len(hlr.json() if hlr.status_code == 200 else [])

        hr = await client.get(f"{_REST}/habits?user_id=eq.{user_id}&is_active=eq.true&select=id", headers=headers)
        total_habits = len(hr.json() if hr.status_code == 200 else [])

        # 4. Calculate attention score (0-100)
        focus_pts      = min(focus_minutes * 2, 60)          # up to 60 pts from focus
        habit_pts      = (habits_today / total_habits * 30) if total_habits else 0  # up to 30 pts
        distract_pen   = min(distractions * 3, 20)           # up to -20 pts penalty
        score          = max(0, min(100, round(focus_pts + habit_pts - distract_pen)))

        # 5. Upsert into attention_scores (one row per user per day)
        score_payload = {
            "user_id": user_id,
            "calculation_date": today,
            "total_score": score,
            "focus_component": focus_pts,
            "habit_component": habit_pts,
            "distraction_component": distract_pen,
            "focus_minutes": focus_minutes,
            "habits_completed": habits_today,
            "habits_total": total_habits,
            "distraction_count": distractions,
        }
        await client.post(
            f"{_REST}/attention_scores",
            headers={**headers, "Prefer": "resolution=merge-duplicates,return=representation"},
            json=score_payload)

    return {"status": "saved", "score": score, "focus_minutes": focus_minutes}


@app.get("/users/progress")
async def get_progress(authorization: str = Header(...)):
    user_id = await _decode_user_id(authorization)
    from datetime import datetime, timezone, timedelta

    headers = _service_headers()
    async with httpx.AsyncClient() as client:
        # Fetch all attention_scores ordered by date
        asr = await client.get(
            f"{_REST}/attention_scores?user_id=eq.{user_id}"
            f"&order=calculation_date.asc&select=total_score,calculation_date,focus_minutes",
            headers=headers)
        scores = asr.json() if asr.status_code == 200 else []

        # All completed sessions for streak + weekly focus
        sr = await client.get(
            f"{_REST}/focus_sessions?user_id=eq.{user_id}&status=eq.%22completed%22"
            f"&select=started_at,actual_duration",
            headers=headers)
        sessions = sr.json() if sr.status_code == 200 else []

        # --- Daily chart data (last 30 days, fill gaps with 0) ---
        today = datetime.now(timezone.utc).date()
        daily_map = {r["calculation_date"]: r["total_score"] for r in scores}
        daily = []
        for i in range(29, -1, -1):
            d = today - timedelta(days=i)
            daily.append({"label": d.strftime("%-m/%-d"), "date": d.isoformat(), "score": daily_map.get(d.isoformat(), 0)})

        # --- Weekly chart data (last 12 weeks, avg score per week) ---
        from collections import defaultdict
        week_scores: dict = defaultdict(list)
        week_minutes: dict = defaultdict(int)
        for r in scores:
            d = datetime.strptime(r["calculation_date"], "%Y-%m-%d").date()
            iso = d.isocalendar()
            key = (iso[0], iso[1])  # (year, week)
            week_scores[key].append(r["total_score"])
            week_minutes[key] += r.get("focus_minutes", 0)

        sorted_weeks = sorted(week_scores.keys())[-12:]
        weekly = []
        for i, wk in enumerate(sorted_weeks):
            vals = week_scores[wk]
            weekly.append({
                "label": f"W{i+1}",
                "week": f"{wk[0]}-W{wk[1]:02d}",
                "score": round(sum(vals) / len(vals)),
                "focus_minutes": week_minutes[wk],
            })

        # --- Weekly focus minutes (current ISO week) ---
        this_week = today.isocalendar()[1]
        this_year = today.isocalendar()[0]
        weekly_minutes = 0
        for s in sessions:
            try:
                dt = datetime.fromisoformat(s["started_at"].replace("Z", "+00:00"))
                iso = dt.date().isocalendar()
                if iso[0] == this_year and iso[1] == this_week:
                    weekly_minutes += (s.get("actual_duration") or 0) // 60
            except Exception:
                pass

        # --- Streak ---
        days_with_sessions = set()
        for s in sessions:
            try:
                dt = datetime.fromisoformat(s["started_at"].replace("Z", "+00:00"))
                days_with_sessions.add(dt.date())
            except Exception:
                pass
        streak, d = 0, today
        while d in days_with_sessions:
            streak += 1
            d -= timedelta(days=1)

        # --- Current level ---
        total_sessions = len(sessions)
        level = 5 if total_sessions >= 25 else 4 if total_sessions >= 10 else 3 if total_sessions >= 3 else 2 if total_sessions >= 1 else 1

    return {
        "daily": daily,
        "weekly": weekly,
        "focus_minutes_this_week": weekly_minutes,
        "streak": streak,
        "current_level": level,
    }


@app.get("/users/stats")
async def get_stats(authorization: str = Header(...)):
    user_id = await _decode_user_id(authorization)
    from datetime import datetime, timezone, timedelta
    today = datetime.now(timezone.utc).date().isoformat()
    headers = _service_headers()

    def calc_streak(sessions):
        """Streak counts only days where ALL 5 ladder tasks were completed (5+ sessions)."""
        if not sessions: return 0
        from collections import defaultdict
        day_counts: dict = defaultdict(int)
        for s in sessions:
            try:
                dt = datetime.fromisoformat(s["started_at"].replace("Z", "+00:00"))
                day_counts[dt.date()] += 1
            except Exception:
                pass
        today_d = datetime.now(timezone.utc).date()
        streak, d = 0, today_d
        while day_counts.get(d, 0) >= 5:
            streak += 1
            d -= timedelta(days=1)
        return streak

    def get_level(n):
        if n >= 25: return 5
        if n >= 10: return 4
        if n >= 3:  return 3
        if n >= 1:  return 2
        return 1

    def compute_ladder(goal_hours: float, streak_days: int) -> list:
        """
        Generates 5 daily attention tasks that grow compound-daily toward the user's focus goal.
        Based on Phillippa Lally (2010) habit formation research: avg 66 days.
        ~4% daily compound growth is below conscious perception but 10x in 66 days.
        """
        TARGET_DAYS = 66
        goal_secs = max(1800, int(goal_hours * 3600))  # minimum 30 min goal
        seeds = [30, 60, 120, 180, 300]
        weights = [0.04, 0.08, 0.17, 0.25, 0.46]
        targets = [max(seed, int(goal_secs * w)) for seed, w in zip(seeds, weights)]
        labels = ["breathing warmup", "light focus", "reading", "sustained focus", "deep focus"]

        def fmt(secs: int, activity: str) -> str:
            if secs < 60:
                return f"{secs} sec {activity}"
            m, s = divmod(secs, 60)
            return f"{m} min {activity}" if s == 0 else f"{m}m {s}s {activity}"

        d = min(streak_days, TARGET_DAYS)
        tasks = []
        for i, (seed, target, label) in enumerate(zip(seeds, targets, labels)):
            if target <= seed:
                duration = seed
            else:
                growth = (target / seed) ** (d / TARGET_DAYS)
                duration = int(seed * growth)
                duration = max(seed, min(target, duration))
            # Round to sensible increments
            if duration < 60:
                duration = max(10, round(duration / 10) * 10)
            elif duration < 300:
                duration = max(30, round(duration / 15) * 15)
            else:
                duration = round(duration / 30) * 30
            tasks.append({"level": i + 1, "duration": duration, "label": fmt(duration, label)})
        return tasks

    async with httpx.AsyncClient() as client:
        # User profile
        ur = await client.get(f"{_REST}/users?id=eq.{user_id}&select=daily_focus_goal", headers=headers)
        user_data = (ur.json() or [{}])[0] if ur.status_code == 200 else {}
        daily_goal = user_data.get("daily_focus_goal") or 4

        # Completed focus sessions
        sr = await client.get(
            f"{_REST}/focus_sessions?user_id=eq.{user_id}&status=eq.%22completed%22&select=id,started_at,actual_duration",
            headers=headers)
        all_sessions = sr.json() if sr.status_code == 200 else []
        today_sessions = [s for s in all_sessions if s.get("started_at", "").startswith(today)]

        # Habits
        hr = await client.get(f"{_REST}/habits?user_id=eq.{user_id}&is_active=eq.true&select=id", headers=headers)
        habits = hr.json() if hr.status_code == 200 else []

        # Today's habit logs
        hlr = await client.get(
            f"{_REST}/habit_logs?user_id=eq.{user_id}&completed_at=gte.{today}T00:00:00Z&select=id",
            headers=headers)
        habit_logs = hlr.json() if hlr.status_code == 200 else []

        # Attention scores (today + yesterday)
        asr = await client.get(
            f"{_REST}/attention_scores?user_id=eq.{user_id}&order=calculation_date.desc&limit=2&select=total_score",
            headers=headers)
        scores = asr.json() if asr.status_code == 200 else []
        today_score = scores[0].get("total_score", 0) if scores else 0
        yesterday_score = scores[1].get("total_score", 0) if len(scores) > 1 else 0

        streak = calc_streak(all_sessions)
        ladder = compute_ladder(goal_hours=float(daily_goal), streak_days=streak)
        tasks_done_today = min(len(today_sessions), 5)

        return {
            "attention_score": today_score,
            "score_delta": today_score - yesterday_score,
            "streak": streak,
            "focus_sessions_today": tasks_done_today,
            "daily_focus_goal": daily_goal,
            "habits_done_today": len(habit_logs),
            "total_habits": len(habits),
            "current_level": get_level(len(all_sessions)),
            "ladder_tasks": ladder,
            "tasks_done_today": tasks_done_today,
            "ladder_complete_today": tasks_done_today >= 5,
        }


@app.get("/health")
async def health():
    return {"status": "ok", "model": "claude-sonnet-4-5"}


@app.get("/ai/nudge")
async def get_nudge(
    app: str = "social media",
    minutes: int = 10,
    count: int = 1,
    authorization: str = Header(...),
):
    """Generate an escalating motivational nudge based on screen time duration."""
    await _decode_user_id(authorization)
    import anthropic as _anthropic

    if count <= 1:
        urgency = "gentle"
        instruction = "A soft, curious observation. Make them aware without judgment."
    elif count == 2:
        urgency = "direct"
        instruction = "More direct. Name what's happening — autopilot scrolling. Still warm."
    elif count == 3:
        urgency = "firm"
        instruction = "Firm and grounded. Ask if this is how they want to spend their time right now."
    else:
        urgency = "urgent"
        instruction = "Cut through the noise. Short, powerful, makes them pause."

    suggest_lock = count >= 2

    client = _anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY", ""))
    msg = client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=60,
        system=(
            f"You generate {urgency} screen-time nudge messages. "
            f"The user has been on {app} for {minutes} minutes — this is nudge #{count}. "
            f"{instruction} "
            "Max 12 words. No emojis. No hashtags. Present tense. Return ONLY the message."
        ),
        messages=[{"role": "user", "content": "Generate nudge."}],
    )
    text = msg.content[0].text.strip().strip('"').strip("'")
    return {"message": text, "suggest_lock": suggest_lock, "nudge_count": count}


@app.get("/ai/thought")
async def get_ai_thought(authorization: str = Header(...)):
    """Generate a fresh discipline/focus thought via Claude."""
    await _decode_user_id(authorization)
    import anthropic as _anthropic
    import random

    THEMES = [
        "deep work and eliminating distraction",
        "building habits that compound over years",
        "the gap between who you are and who you want to be",
        "consistency over motivation",
        "protecting your attention as your most valuable resource",
        "the identity shift that precedes lasting change",
        "delayed gratification and long-term thinking",
        "showing up every day even when you don't feel like it",
        "the power of a single focused hour",
        "mastering the mundane tasks that lead to extraordinary outcomes",
    ]
    theme = random.choice(THEMES)

    client = _anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY", ""))
    msg = client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=120,
        system=(
            "You are a monk-like wisdom distiller. Generate a single, punchy, original thought "
            "about discipline, focus, and achieving goals. "
            "Rules: max 20 words, no hashtags, no emojis, no quotes around the text, "
            "present tense, philosophical and actionable. "
            "Return ONLY the thought — nothing else."
        ),
        messages=[{"role": "user", "content": f"Theme: {theme}"}],
    )
    thought = msg.content[0].text.strip().strip('"').strip("'")
    return {"quote": thought, "author": "AI Monk", "read": "15 sec", "ai": True}


# ── User profile endpoints ────────────────────────────────────────────────────

import httpx

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET", "")

_REST = f"{SUPABASE_URL}/rest/v1"
_AUTH_ADMIN = f"{SUPABASE_URL}/auth/v1/admin"

def _service_headers():
    return {"apikey": SUPABASE_SERVICE_ROLE_KEY, "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}"}

async def _decode_user_id(authorization: str) -> str:
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing token")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(
                f"{SUPABASE_URL}/auth/v1/user",
                headers={"apikey": SUPABASE_ANON_KEY, "Authorization": f"Bearer {token}"},
            )
            if r.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid token")
            user_id = r.json().get("id")
            if not user_id:
                raise HTTPException(status_code=401, detail="Invalid token")
            return user_id
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Token validation failed")

DEFAULT_HABITS = [
    {"name": "Reading",    "icon": "book",     "description": "Read for 20+ minutes"},
    {"name": "Exercise",   "icon": "dumbbell", "description": "Physical movement"},
    {"name": "Meditation", "icon": "brain",    "description": "Mindfulness practice"},
    {"name": "Journaling", "icon": "pen",      "description": "Reflect on the day"},
]

async def _get_or_create_user(user_id: str, token: str) -> dict:
    """Fetch user row, create it if it doesn't exist yet."""
    headers = {**_service_headers(), "Content-Type": "application/json", "Prefer": "return=representation"}
    async with httpx.AsyncClient() as client:
        r = await client.get(f"{_REST}/users?id=eq.{user_id}", headers=headers)
        rows = r.json()
        if rows:
            return rows[0]
        # Get email + display_name from Supabase auth
        auth_r = await client.get(
            f"{SUPABASE_URL}/auth/v1/user",
            headers={"apikey": SUPABASE_ANON_KEY, "Authorization": f"Bearer {token}"},
        )
        auth_data = auth_r.json() if auth_r.status_code == 200 else {}
        email = auth_data.get("email", "")
        meta = auth_data.get("user_metadata") or {}
        display_name = meta.get("display_name") or meta.get("full_name") or email.split("@")[0]
        # Create user row
        create_r = await client.post(
            f"{_REST}/users",
            headers=headers,
            json={"id": user_id, "email": email, "display_name": display_name},
        )
        user = create_r.json()[0] if create_r.status_code in (200, 201) else {}
        # Seed default habits
        habits = [{"user_id": user_id, **h} for h in DEFAULT_HABITS]
        await client.post(f"{_REST}/habits", headers=headers, json=habits)
        # Seed notification prefs
        await client.post(f"{_REST}/notification_preferences", headers=headers, json={"user_id": user_id})
        # Seed free subscription
        await client.post(f"{_REST}/subscriptions", headers=headers, json={"user_id": user_id, "plan_type": "free", "status": "active"})
        return user

@app.get("/users/me")
async def get_me(authorization: str = Header(...)):
    user_id = await _decode_user_id(authorization)
    token = authorization.removeprefix("Bearer ").strip()
    user = await _get_or_create_user(user_id, token)
    return user

_USER_WRITABLE_FIELDS = {
    "display_name", "age", "gender", "occupation",
    "work_start_time", "work_end_time", "daily_focus_goal", "onboarding_complete",
}

@app.put("/users/me")
async def update_me(request: Request, authorization: str = Header(...)):
    user_id = await _decode_user_id(authorization)
    token = authorization.removeprefix("Bearer ").strip()
    await _get_or_create_user(user_id, token)
    raw = await request.json()
    # Only allow whitelisted fields — never let the user overwrite id, email, etc.
    body = {k: v for k, v in raw.items() if k in _USER_WRITABLE_FIELDS and v is not None}
    if not body:
        raise HTTPException(status_code=400, detail="No valid fields to update")
    headers = {**_service_headers(), "Content-Type": "application/json", "Prefer": "return=representation"}
    async with httpx.AsyncClient() as client:
        r = await client.patch(f"{_REST}/users?id=eq.{user_id}", headers=headers, json=body)
        rows = r.json()
        return rows[0] if rows else {}

@app.delete("/users/me", status_code=204)
async def delete_me(authorization: str = Header(...)):
    import logging
    logger = logging.getLogger("delete_me")

    user_id = await _decode_user_id(authorization)
    headers = _service_headers()

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            # 1. Delete Supabase Auth user first — this is what allows re-signup with the same email
            auth_r = await client.delete(f"{_AUTH_ADMIN}/users/{user_id}", headers=headers)
            logger.info(f"Supabase auth delete status: {auth_r.status_code} — {auth_r.text[:200]}")
            if auth_r.status_code not in (200, 204):
                raise HTTPException(
                    status_code=502,
                    detail=f"Failed to remove auth account (Supabase returned {auth_r.status_code}). Please try again.",
                )

            # 2. Delete profile row (cascade removes related rows)
            await client.delete(f"{_REST}/users?id=eq.{user_id}", headers=headers)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"delete_me error for {user_id}: {e}")
        raise HTTPException(status_code=502, detail="Could not reach auth provider. Check your connection and try again.")


if __name__ == "__main__":
    print("AI Monk dev server starting on http://localhost:8001")
    uvicorn.run(app, host="127.0.0.1", port=8001, log_level="info")
