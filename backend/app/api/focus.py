from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.focus import StartSessionRequest, EndSessionRequest, DistractionRequest, FocusSessionResponse, LogSessionRequest
from app.services import focus_service, progress_service
from app.services.account_service import one_at_a_time
from app.utils.pagination import PaginatedResponse
from app.utils.timezone import date_in_tz

router = APIRouter()


@router.post("/sessions", status_code=201)
async def log_completed_session(
    body: LogSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Log a completed focus session in one call (mobile client)."""
    from datetime import datetime, timezone, timedelta
    from sqlalchemy import select
    from app.models.focus_session import FocusSession
    now = datetime.now(timezone.utc)
    ended_at = min(body.ended_at or now, now)
    if body.ended_at:
        await one_at_a_time(db, current_user.id)
        sent_before = await db.scalar(
            select(FocusSession.id)
            .where(FocusSession.user_id == current_user.id, FocusSession.ended_at == ended_at)
            .limit(1)
        )
        if sent_before:
            return {"status": "ok", "duration_minutes": body.duration_minutes}
    session = FocusSession(
        user_id=current_user.id,
        planned_duration=body.duration_minutes,
        actual_duration=body.duration_minutes,
        status="completed",
        started_at=ended_at - timedelta(minutes=body.duration_minutes),
        ended_at=ended_at,
    )
    db.add(session)
    await db.commit()
    await progress_service.upsert_daily_score(
        db, current_user, day=date_in_tz(current_user.timezone, ended_at)
    )
    return {"status": "ok", "duration_minutes": body.duration_minutes}


@router.post("/start", response_model=FocusSessionResponse, status_code=201)
async def start_focus(
    body: StartSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await focus_service.start_session(db, current_user.id, body.planned_duration)


@router.post("/end", response_model=FocusSessionResponse)
async def end_focus(
    body: EndSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = await focus_service.end_session(db, current_user.id, body.session_id, body.status)
    await progress_service.upsert_daily_score(db, current_user)
    return session


@router.post("/distraction", response_model=FocusSessionResponse)
async def log_distraction(
    body: DistractionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await focus_service.log_distraction(db, current_user.id, body.session_id)


@router.get("/active", response_model=FocusSessionResponse | None)
async def get_active(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await focus_service.get_active_session(db, current_user.id)


@router.get("/history")
async def get_history(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    sessions, total = await focus_service.get_session_history(db, current_user.id, page, page_size)
    return PaginatedResponse.build(
        items=[FocusSessionResponse.model_validate(s) for s in sessions],
        total=total, page=page, page_size=page_size,
    )
