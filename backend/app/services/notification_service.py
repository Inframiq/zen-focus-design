import uuid
import logging

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.notification_preferences import NotificationPreferences
from app.models.user import User

logger = logging.getLogger(__name__)


async def get_or_create_preferences(db: AsyncSession, user_id: uuid.UUID) -> NotificationPreferences:
    result = await db.execute(
        select(NotificationPreferences).where(NotificationPreferences.user_id == user_id)
    )
    prefs = result.scalar_one_or_none()
    if not prefs:
        prefs = NotificationPreferences(user_id=user_id)
        db.add(prefs)
        await db.commit()
        await db.refresh(prefs)
    return prefs


async def update_preferences(db: AsyncSession, user_id: uuid.UUID, updates: dict) -> NotificationPreferences:
    prefs = await get_or_create_preferences(db, user_id)
    for k, v in updates.items():
        if v is not None:
            setattr(prefs, k, v)
    await db.commit()
    await db.refresh(prefs)
    return prefs


async def send_fcm(fcm_token: str, title: str, body: str):
    """Send a single FCM push notification."""
    try:
        import firebase_admin
        from firebase_admin import messaging
        message = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            token=fcm_token,
        )
        messaging.send(message)
    except Exception as exc:
        logger.error(f"FCM send failed: {exc}")
