from fastapi import Request
from jose import JWTError, jwt
from slowapi import Limiter
from slowapi.util import get_remote_address


def visitor_address(request: Request) -> str:
    """
    The visitor's own address, for routes without sign-in. Render puts Cloudflare in front,
    which sets this header itself and refuses requests that bring their own.
    """
    return request.headers.get("cf-connecting-ip") or get_remote_address(request)


def user_or_address(request: Request) -> str:
    """
    Limits each user separately. Behind a host's proxy everyone seems to share one address.

    Only for routes that use get_current_user: limits are applied after the route's
    dependencies, so it has already verified this token. Elsewhere a made-up token would
    get its own limit; use visitor_address there.
    """
    token = request.headers.get("authorization", "").removeprefix("Bearer ").strip()
    try:
        return jwt.get_unverified_claims(token)["sub"]
    except (JWTError, KeyError):
        return visitor_address(request)


limiter = Limiter(key_func=user_or_address)
