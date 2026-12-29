import logging
import uuid

from fastapi import HTTPException, status
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User

logger = logging.getLogger(__name__)


async def delete_account(db: AsyncSession, user_id: uuid.UUID) -> None:
    """Erases the sign-in and everything stored about the user."""
    # The sign-in goes first: if that fails, stop, so the user can try again and no
    # account is left behind without its data.
    try:
        from app.core.supabase import supabase_client
        supabase_client.auth.admin.delete_user(str(user_id))
    except Exception as e:
        logger.error(f"Failed to delete Supabase auth user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not remove account from auth provider. Please try again.",
        )

    # Every other table is removed with it (ON DELETE CASCADE)
    await db.execute(delete(User).where(User.id == user_id))
    await db.commit()
