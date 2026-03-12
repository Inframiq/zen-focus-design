from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
import aioredis

from app.core.database import get_db
from app.core.redis import get_redis
from app.core.security import get_token_remaining_seconds
from app.schemas.auth import SignupRequest, LoginRequest, RefreshRequest, LogoutRequest, TokenResponse
from app.services import auth_service
from app.api.deps import get_current_user, security
from app.models.user import User
from fastapi.security import HTTPAuthorizationCredentials
from fastapi import Depends as FastDepends

router = APIRouter()


@router.post("/signup", response_model=TokenResponse, status_code=201)
async def signup(body: SignupRequest, db: AsyncSession = Depends(get_db)):
    user = await auth_service.create_user(db, body.email, body.password, body.display_name, body.timezone)
    return await auth_service.create_tokens(db, user.id)


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await auth_service.authenticate_user(db, body.email, body.password)
    return await auth_service.create_tokens(db, user.id)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(body: RefreshRequest, db: AsyncSession = Depends(get_db)):
    return await auth_service.rotate_refresh_token(db, body.refresh_token)


@router.post("/logout", status_code=204)
async def logout(
    body: LogoutRequest,
    credentials: HTTPAuthorizationCredentials = FastDepends(security),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    access_token = credentials.credentials
    ttl = get_token_remaining_seconds(access_token)
    if ttl > 0:
        await redis.setex(f"denylist:{access_token}", ttl, "1")
    await auth_service.revoke_refresh_token(db, body.refresh_token)
