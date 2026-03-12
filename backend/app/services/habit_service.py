import uuid
from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_

from app.models.habit import Habit
from app.models.habit_log import HabitLog


async def create_habit(db: AsyncSession, user_id: uuid.UUID, name: str, description: str | None, icon: str | None) -> Habit:
    habit = Habit(user_id=user_id, name=name, description=description, icon=icon)
    db.add(habit)
    await db.commit()
    await db.refresh(habit)
    return habit


async def get_habits(db: AsyncSession, user_id: uuid.UUID) -> list[Habit]:
    result = await db.execute(
        select(Habit).where(Habit.user_id == user_id, Habit.is_active == True).order_by(Habit.created_at)
    )
    return result.scalars().all()


async def update_habit(db: AsyncSession, user_id: uuid.UUID, habit_id: uuid.UUID, **kwargs) -> Habit:
    result = await db.execute(select(Habit).where(Habit.id == habit_id, Habit.user_id == user_id))
    habit = result.scalar_one_or_none()
    if not habit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Habit not found")
    for k, v in kwargs.items():
        if v is not None:
            setattr(habit, k, v)
    await db.commit()
    await db.refresh(habit)
    return habit


async def delete_habit(db: AsyncSession, user_id: uuid.UUID, habit_id: uuid.UUID):
    result = await db.execute(select(Habit).where(Habit.id == habit_id, Habit.user_id == user_id))
    habit = result.scalar_one_or_none()
    if not habit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Habit not found")
    habit.is_active = False
    await db.commit()


async def complete_habit(db: AsyncSession, user_id: uuid.UUID, habit_id: uuid.UUID, target_date: date | None = None) -> HabitLog:
    target_date = target_date or date.today()

    # Check existing completion for this date
    result = await db.execute(
        select(HabitLog).where(
            HabitLog.habit_id == habit_id,
            HabitLog.user_id == user_id,
            func.date(HabitLog.completed_at) == target_date,
        )
    )
    if result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already completed today")

    log = HabitLog(habit_id=habit_id, user_id=user_id)
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return log


async def uncomplete_habit(db: AsyncSession, user_id: uuid.UUID, habit_id: uuid.UUID):
    result = await db.execute(
        select(HabitLog).where(
            HabitLog.habit_id == habit_id,
            HabitLog.user_id == user_id,
            func.date(HabitLog.completed_at) == date.today(),
        )
    )
    log = result.scalar_one_or_none()
    if log:
        await db.delete(log)
        await db.commit()


async def get_habits_today(db: AsyncSession, user_id: uuid.UUID) -> list[dict]:
    habits = await get_habits(db, user_id)
    today = date.today()

    completed_ids = set()
    if habits:
        habit_ids = [h.id for h in habits]
        result = await db.execute(
            select(HabitLog.habit_id).where(
                HabitLog.user_id == user_id,
                HabitLog.habit_id.in_(habit_ids),
                func.date(HabitLog.completed_at) == today,
            )
        )
        completed_ids = {row[0] for row in result.all()}

    return [
        {**h.__dict__, "completed_today": h.id in completed_ids, "streak": 0}
        for h in habits
    ]
