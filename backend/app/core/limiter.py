from fastapi import Request
from jose import JWTError, jwt
from slowapi import Limiter
from slowapi.util import get_remote_address


def user_or_address(request: Request) -> str:
    """
    Limits each user separately. Behind a host's proxy everyone seems to share one address.

    Limits are applied after the route's dependencies, so get_current_user has already
    verified this token.
    """
    token = request.headers.get("authorization", "").removeprefix("Bearer ").strip()
    try:
        return jwt.get_unverified_claims(token)["sub"]
    except (JWTError, KeyError):
        return get_remote_address(request)


limiter = Limiter(key_func=user_or_address)
