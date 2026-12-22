import asyncio
import logging
from datetime import date
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


def _run(coro):
    """Run a coroutine from a sync Celery task."""
    return asyncio.get_event_loop().run_until_complete(coro)


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def recalculate_daily_score(self, user_id: str):
    """Recalculate one user's score on demand. Requests do this inline themselves."""
    async def _run_task():
        from app.core.database import AsyncSessionLocal
        from app.models.user import User
        from app.services.progress_service import upsert_daily_score
        import uuid

        async with AsyncSessionLocal() as db:
            user = await db.get(User, uuid.UUID(user_id))
            if user:
                await upsert_daily_score(db, user)

    try:
        _run(_run_task())
    except Exception as exc:
        logger.error(f"recalculate_daily_score failed for {user_id}: {exc}")
        raise self.retry(exc=exc)


@celery_app.task
def nightly_score_recalculation():
    """Recalculate scores for all active users at midnight."""
    async def _run_task():
        from app.core.database import AsyncSessionLocal
        from app.models.user import User
        from app.services.progress_service import upsert_daily_score
        from sqlalchemy import select

        async with AsyncSessionLocal() as db:
            result = await db.execute(select(User))
            for user in result.scalars().all():
                try:
                    await upsert_daily_score(db, user)
                except Exception as exc:
                    logger.error(f"Nightly score failed for {user.id}: {exc}")

    _run(_run_task())


@celery_app.task
def send_morning_notifications():
    """Send morning focus reminders to users with morning_reminder enabled."""
    async def _run_task():
        from app.core.database import AsyncSessionLocal
        from app.models.user import User
        from app.models.notification_preferences import NotificationPreferences
        from app.services.notification_service import send_fcm
        from sqlalchemy import select

        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(User.fcm_token, User.display_name)
                .join(NotificationPreferences, NotificationPreferences.user_id == User.id)
                .where(
                    NotificationPreferences.morning_reminder == True,
                    User.fcm_token.isnot(None),
                )
            )
            for fcm_token, display_name in result.all():
                await send_fcm(fcm_token, "Morning Practice", f"Good morning, {display_name}. Your focus session awaits.")

    _run(_run_task())


@celery_app.task
def send_evening_notifications():
    """Send evening reflection reminders."""
    async def _run_task():
        from app.core.database import AsyncSessionLocal
        from app.models.user import User
        from app.models.notification_preferences import NotificationPreferences
        from app.services.notification_service import send_fcm
        from sqlalchemy import select

        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(User.fcm_token, User.display_name)
                .join(NotificationPreferences, NotificationPreferences.user_id == User.id)
                .where(
                    NotificationPreferences.evening_reminder == True,
                    User.fcm_token.isnot(None),
                )
            )
            for fcm_token, display_name in result.all():
                await send_fcm(fcm_token, "Evening Reflection", "Take a moment to reflect on today.")

    _run(_run_task())


@celery_app.task
def aggregate_screen_time_to_attention_score():
    """Hourly: convert today's social screen time into distraction_count on AttentionScore."""
    async def _run_task():
        from app.core.database import AsyncSessionLocal
        from app.models.screen_time import ScreenTimeReport
        from app.models.attention_score import AttentionScore
        from sqlalchemy import select, func

        today = date.today()
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(
                    ScreenTimeReport.user_id,
                    func.sum(ScreenTimeReport.total_social_minutes).label("total_social"),
                )
                .where(func.date(ScreenTimeReport.reported_at) == today)
                .group_by(ScreenTimeReport.user_id)
            )
            for user_id, total_social in result.all():
                # 1 distraction count per 5-min social block over a 10-min baseline
                distraction_count = max(0, int((total_social - 10) / 5))
                score_result = await db.execute(
                    select(AttentionScore).where(
                        AttentionScore.user_id == user_id,
                        AttentionScore.calculation_date == today,
                    )
                )
                score = score_result.scalar_one_or_none()
                if score:
                    score.distraction_count = distraction_count
                    await db.commit()

    _run(_run_task())
