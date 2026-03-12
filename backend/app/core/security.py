from datetime import datetime, timezone
from jose import JWTError, jwt
from app.core.config import settings


def decode_supabase_token(token: str) -> dict:
    """
    Verify and decode a Supabase-issued JWT.
    Supabase signs tokens with HS256 using SUPABASE_JWT_SECRET.
    Returns payload dict with 'sub' (Supabase user UUID) and 'email'.
    Raises JWTError on invalid / expired token.
    """
    return jwt.decode(
        token,
        settings.SUPABASE_JWT_SECRET,
        algorithms=["HS256"],
        options={"verify_aud": False},   # Supabase tokens have no 'aud' claim
    )


def get_token_remaining_seconds(token: str) -> int:
    """Returns remaining TTL in seconds for a Supabase access token."""
    try:
        payload = decode_supabase_token(token)
        exp = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        remaining = (exp - datetime.now(timezone.utc)).total_seconds()
        return max(0, int(remaining))
    except JWTError:
        return 0
