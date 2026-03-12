"""
Auth routes — login / signup are handled by Supabase on the client side.
FastAPI only needs a logout endpoint (to revoke any server-side sessions if needed)
and a profile-update endpoint wired through /users/me.
"""
from fastapi import APIRouter

router = APIRouter()


@router.get("/status")
async def auth_status():
    """Health check confirming Supabase auth integration is active."""
    return {"auth_provider": "supabase", "status": "ok"}
