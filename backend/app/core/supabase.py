import logging

from fastapi.concurrency import run_in_threadpool
from gotrue.errors import AuthApiError
from supabase import Client, create_client

from app.core.config import settings

logger = logging.getLogger(__name__)

# Service role, for admin operations only
supabase_client: Client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)


async def find_auth_email(user_id: str) -> str | None:
    """The email this sign-in uses now, or None if the sign-in was deleted."""
    # The client is synchronous, so keep it off the event loop
    try:
        found = await run_in_threadpool(supabase_client.auth.admin.get_user_by_id, user_id)
    except AuthApiError as e:
        if e.status == 404:
            return None
        raise
    return found.user.email or ""


async def delete_auth_user(user_id: str) -> None:
    try:
        await run_in_threadpool(supabase_client.auth.admin.delete_user, user_id)
    except AuthApiError as e:
        if e.status != 404:  # already gone: a second try must still erase the data
            raise
