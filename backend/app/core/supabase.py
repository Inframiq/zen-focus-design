from supabase import create_client, Client
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)

# Initialize Supabase client (service role - for admin operations)
supabase_client: Client = create_client(
    settings.SUPABASE_URL,
    settings.SUPABASE_SERVICE_ROLE_KEY
)

# Supabase client for user operations (anon key)
supabase_user_client: Client = create_client(
    settings.SUPABASE_URL,
    settings.SUPABASE_ANON_KEY
)

async def get_supabase_admin() -> Client:
    """Get Supabase admin client (service role)"""
    return supabase_client

async def get_supabase_user() -> Client:
    """Get Supabase user client (anon key)"""
    return supabase_user_client

def verify_supabase_token(token: str):
    """Verify Supabase JWT token"""
    try:
        import jwt
        decoded = jwt.decode(
            token,
            settings.SUPABASE_JWT_SECRET,
            algorithms=["HS256"]
        )
        return decoded
    except Exception as e:
        logger.error(f"Token verification failed: {e}")
        raise
