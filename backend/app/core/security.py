import logging
import time

import httpx
from jose import JWTError, jwk, jwt

from app.core.config import settings

logger = logging.getLogger(__name__)


_jwks_cache: list[dict] = []
_jwks_fetched_at = 0.0
JWKS_REFRESH_SECONDS = 60


def _fetch_jwks(refresh: bool = False) -> list[dict]:
    """
    Fetch Supabase's public JWKS and cache it. _keys_for refreshes it when Supabase
    starts signing with a new key.
    Failures are not cached, so a network blip can't lock everyone out.
    Used to verify ES256-signed JWTs (newer Supabase projects).
    """
    global _jwks_cache, _jwks_fetched_at
    if _jwks_cache and not refresh:
        return _jwks_cache
    url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
    try:
        response = httpx.get(url, timeout=10)
        response.raise_for_status()
        keys = response.json().get("keys", [])
        logger.info("Loaded %d key(s) from Supabase JWKS", len(keys))
        _jwks_cache = keys
        _jwks_fetched_at = time.monotonic()
        return keys
    except Exception as e:
        logger.warning("Failed to fetch Supabase JWKS from %s: %s", url, e)
        return []


def _keys_for(kid: str | None) -> list[dict]:
    """The known keys. An unknown kid may be a new key, so look again, at most once a minute."""
    keys = _fetch_jwks()
    if (
        keys
        and kid not in [k.get("kid") for k in keys]
        and time.monotonic() - _jwks_fetched_at > JWKS_REFRESH_SECONDS
    ):
        keys = _fetch_jwks(refresh=True) or keys
    return keys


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
        kid = header.get("kid")
        jwks_keys = _keys_for(kid)
        if not jwks_keys:
            raise JWTError("No JWKS keys available to verify ES256 token")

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
