import json
import logging
import re

from fastapi import APIRouter, Depends, Request
from redis.asyncio import Redis
from redis.exceptions import RedisError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.features import within_daily_ai_budget
from app.core.limiter import limiter
from app.core.redis import get_redis
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.focus_lock import LockRequest, UnlockRequest, LockResponse, LockHistoryItem, ValidateUnlockRequest, ValidateUnlockResponse
from app.services import focus_lock_service

router = APIRouter()
MAX_UNLOCK_REQUESTS = 50  # per user and day
logger = logging.getLogger(__name__)


@router.post("", response_model=LockResponse, status_code=201)
async def create_lock(
    body: LockRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Activate a Focus Lock — blocks specified apps for the given duration.
    Called by Flutter when user confirms the lock (either from AI suggestion or manually).
    """
    lock = await focus_lock_service.create_lock(
        db, current_user.id, body.apps, body.duration_minutes
    )
    return focus_lock_service.build_lock_response(lock)


@router.get("/active", response_model=LockResponse | None)
async def get_active_lock(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Returns the current active lock or null.
    Flutter polls this on startup to restore lock state after app restarts.
    """
    lock = await focus_lock_service.get_active_lock(db, current_user.id)
    if not lock:
        return None
    return focus_lock_service.build_lock_response(lock)


@router.delete("/active", response_model=LockResponse)
async def unlock_early(
    body: UnlockRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Unlock early — requires a reason (adds friction by design).
    The reason is stored and surfaced to the user in their lock history.
    """
    lock = await focus_lock_service.unlock_early(db, current_user.id, body.reason)
    return focus_lock_service.build_lock_response(lock)


@router.post("/validate-unlock", response_model=ValidateUnlockResponse)
@limiter.limit("10/minute")
async def validate_unlock(
    request: Request,
    body: ValidateUnlockRequest,
    current_user: User = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
):
    """
    Ask The Monk to evaluate whether the unlock reason is genuine.
    Returns approved=True if the reason is legitimate, False to push back.
    """
    from app.agents.base_agent import BaseAgent

    try:
        allowed = await within_daily_ai_budget(current_user.id, "unlock", MAX_UNLOCK_REQUESTS, redis)
    except RedisError:
        logger.exception("Could not count unlock requests")
        allowed = True  # better than keeping someone locked out
    if not allowed:
        return ValidateUnlockResponse(
            approved=False, message="You've asked many times today. Your lock will end when its timer does."
        )

    class MonkUnlockAgent(BaseAgent):
        def __init__(self):
            super().__init__(temperature=0.4, max_tokens=120)

        def system_prompt(self) -> str:
            return (
                "You are The Monk — a calm, discerning guide who evaluates unlock requests during focus sessions. "
                "Your job is to decide if the reason given is genuinely urgent or important enough to break focus. "
                "Respond ONLY with a JSON object: {\"approved\": true/false, \"message\": \"<1-2 sentence response>\"}. "
                "Approve if the reason is a real emergency, urgent work need, or clearly legitimate. "
                "Deny with compassionate firmness if it sounds like distraction, boredom, or a weak excuse. "
                "Always approve if the user may be in danger or mentions self-harm, and urge them to contact emergency services or someone they trust. "
                "Never claim to be human. Never explain your reasoning beyond the message field."
            )

    apps_str = ", ".join(body.locked_apps)[:300] if body.locked_apps else "social apps"
    elapsed_str = f"{body.minutes_elapsed} min" if body.minutes_elapsed else "a short time"

    prompt = (
        f"The user has been in a focus lock on {apps_str} for {elapsed_str} "
        f"(of a {body.duration_minutes}-minute session). "
        f"They want to unlock early. Their reason: \"{body.reason}\""
    )

    try:
        agent = MonkUnlockAgent()
        raw = await agent.complete([{"role": "user", "content": prompt}])
        match = re.search(r'\{.*\}', raw, re.DOTALL)
        if match:
            result = json.loads(match.group())
            return ValidateUnlockResponse(
                approved=result.get("approved") is True,
                message=str(result.get("message", "Stay focused."))
            )
    except Exception:
        logger.exception("Unlock evaluation failed")
        return ValidateUnlockResponse(
            approved=False, message="The monk can't be reached right now. Try again in a moment."
        )

    return ValidateUnlockResponse(approved=False, message="Stay with your intention. The lock remains.")


@router.get("/history", response_model=list[LockHistoryItem])
async def lock_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Past lock sessions — shows the user how often they've needed locking."""
    locks = await focus_lock_service.get_lock_history(db, current_user.id)
    return [focus_lock_service.build_lock_response(l) for l in locks]
