from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.habit import CreateHabitRequest, UpdateHabitRequest, HabitResponse, HabitWithStatus, SyncHabitsRequest, SyncHabitsResponse
from app.services import habit_service, progress_service
from app.utils.timezone import today_in_tz
import uuid

router = APIRouter()


@router.post("", response_model=HabitResponse, status_code=201)
async def create_habit(
    body: CreateHabitRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await habit_service.create_habit(db, current_user.id, body.name, body.description, body.icon)


@router.get("", response_model=list[HabitResponse])
async def list_habits(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await habit_service.get_habits(db, current_user.id)


@router.get("/today", response_model=list[HabitWithStatus])
async def habits_today(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await habit_service.get_habits_today(db, current_user.id, today_in_tz(current_user.timezone))


@router.put("/sync", response_model=SyncHabitsResponse)
async def sync_habits(
    body: SyncHabitsRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Make the server match the phone's full habit list and today's completions.
    The phone owns habits; this keeps scores and streaks correct. Repeatable.
    """
    await habit_service.sync_habits(
        db, current_user.id, body.habits, today_in_tz(current_user.timezone)
    )
    score, _ = await progress_service.upsert_daily_score(db, current_user)
    return {"completed": score.habits_completed, "total": score.habits_total}


@router.put("/{habit_id}", response_model=HabitResponse)
async def update_habit(
    habit_id: uuid.UUID,
    body: UpdateHabitRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await habit_service.update_habit(db, current_user.id, habit_id, **body.model_dump(exclude_none=True))


@router.delete("/{habit_id}", status_code=204)
async def delete_habit(
    habit_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await habit_service.delete_habit(db, current_user.id, habit_id)


@router.post("/{habit_id}/complete", status_code=201)
async def complete_habit(
    habit_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    log = await habit_service.complete_habit(
        db, current_user.id, habit_id, today_in_tz(current_user.timezone)
    )
    await progress_service.upsert_daily_score(db, current_user)
    return {"id": str(log.id), "completed_at": log.completed_at}


@router.delete("/{habit_id}/complete", status_code=204)
async def uncomplete_habit(
    habit_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await habit_service.uncomplete_habit(
        db, current_user.id, habit_id, today_in_tz(current_user.timezone)
    )
    await progress_service.upsert_daily_score(db, current_user)
