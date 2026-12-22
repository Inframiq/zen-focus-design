import uuid
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError

from app.models.habit import Habit
from app.models.habit_log import HabitLog
from app.schemas.habit import SyncedHabit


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


async def complete_habit(db: AsyncSession, user_id: uuid.UUID, habit_id: uuid.UUID, day: date) -> HabitLog:
    """day is the calendar day in the user's own timezone."""
    habit = (await db.execute(
        select(Habit.id).where(Habit.id == habit_id, Habit.user_id == user_id, Habit.is_active == True)
    )).scalar_one_or_none()
    if not habit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Habit not found")

    log = HabitLog(habit_id=habit_id, user_id=user_id, completed_on=day)
    db.add(log)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already completed today")
    await db.refresh(log)
    return log


async def uncomplete_habit(db: AsyncSession, user_id: uuid.UUID, habit_id: uuid.UUID, day: date):
    await db.execute(
        delete(HabitLog).where(
            HabitLog.habit_id == habit_id, HabitLog.user_id == user_id, HabitLog.completed_on == day
        )
    )
    await db.commit()


async def get_habits_today(db: AsyncSession, user_id: uuid.UUID, today: date) -> list[dict]:
    habits = await get_habits(db, user_id)
    result = await db.execute(
        select(HabitLog.habit_id).where(HabitLog.user_id == user_id, HabitLog.completed_on == today)
    )
    completed_ids = set(result.scalars().all())
    return [
        {**h.__dict__, "completed_today": h.id in completed_ids, "streak": 0}
        for h in habits
    ]


async def sync_habits(db: AsyncSession, user_id: uuid.UUID, habits: list[SyncedHabit], today: date):
    """Upsert the phone's habits, retire any it no longer has, and match today's completions."""
    by_client_id = {h.client_id: h for h in habits}

    await db.execute(
        update(Habit)
        .where(
            Habit.user_id == user_id,
            Habit.is_active == True,
            or_(Habit.client_id.is_(None), Habit.client_id.not_in(by_client_id)),
        )
        .values(is_active=False)
    )

    # Fixed order, so two syncs at once can't deadlock on each other's rows.
    for client_id, habit in sorted(by_client_id.items()):
        values = {"name": habit.name, "icon": habit.icon, "is_active": True}
        habit_id = (await db.execute(
            insert(Habit)
            .values(user_id=user_id, client_id=client_id, **values)
            .on_conflict_do_update(index_elements=["user_id", "client_id"], set_=values)
            .returning(Habit.id)
        )).scalar_one()
        if habit.done:
            await db.execute(
                insert(HabitLog)
                .values(habit_id=habit_id, user_id=user_id, completed_on=today)
                .on_conflict_do_nothing(index_elements=["habit_id", "completed_on"])
            )
        else:
            await db.execute(
                delete(HabitLog).where(HabitLog.habit_id == habit_id, HabitLog.completed_on == today)
            )
    await db.commit()
