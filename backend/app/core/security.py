import logging
from datetime import datetime, timezone

import httpx
from jose import JWTError, jwk, jwt

from app.core.config import settings

logger = logging.getLogger(__name__)


_jwks_cache: list[dict] = []


def _fetch_jwks() -> list[dict]:
    """
    Fetch Supabase's public JWKS and cache it for the lifetime of the process.
    Failures are not cached, so a network blip can't lock everyone out.
    Used to verify ES256-signed JWTs (newer Supabase projects).
    """
    global _jwks_cache
    if _jwks_cache:
        return _jwks_cache
    url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
    try:
        response = httpx.get(url, timeout=10)
        response.raise_for_status()
        keys = response.json().get("keys", [])
        logger.info("Loaded %d key(s) from Supabase JWKS", len(keys))
        _jwks_cache = keys
        return keys
    except Exception as e:
        logger.warning("Failed to fetch Supabase JWKS from %s: %s", url, e)
        return []


def decode_supabase_token(token: str) -> dict:
    """
    Verify and decode a Supabase-issued JWT.

    Supabase newer projects sign with ES256 (asymmetric ECDSA — verified via JWKS).
    Older projects use HS256 (symmetric — verified via SUPABASE_JWT_SECRET).
    We detect the algorithm from the token header and handle both.

    Returns the payload dict with 'sub' (Supabase user UUID) and 'email'.
    Raises JWTError on invalid / expired / unverifiable token.
    """
    try:
        header = jwt.get_unverified_header(token)
    except JWTError as e:
        raise JWTError(f"Malformed token header: {e}")

    alg = header.get("alg", "HS256")

    if alg == "HS256":
        return jwt.decode(
            token,
            settings.SUPABASE_JWT_SECRET,
            algorithms=["HS256"],
            options={"verify_aud": False},
        )

    if alg == "ES256":
        jwks_keys = _fetch_jwks()
        if not jwks_keys:
            raise JWTError("No JWKS keys available to verify ES256 token")

        kid = header.get("kid")
        # Try matching key by kid first, then try all keys
        ordered = sorted(jwks_keys, key=lambda k: k.get("kid") != kid)
        last_err: Exception = JWTError("No key matched")
        for key_data in ordered:
            try:
                public_key = jwk.construct(key_data, algorithm="ES256")
                return jwt.decode(
                    token,
                    public_key.to_dict(),
                    algorithms=["ES256"],
                    options={"verify_aud": False},
                )
            except JWTError as e:
                last_err = e
                continue

        raise JWTError(f"ES256 verification failed with all JWKS keys: {last_err}")

    raise JWTError(f"Unsupported JWT algorithm: {alg}")


def get_token_remaining_seconds(token: str) -> int:
    """Returns remaining TTL in seconds for a Supabase access token."""
    try:
        payload = decode_supabase_token(token)
        exp = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        remaining = (exp - datetime.now(timezone.utc)).total_seconds()
        return max(0, int(remaining))
    except JWTError:
        return 0
