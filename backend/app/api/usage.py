from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession
from redis.asyncio import Redis

from app.core.database import get_db
from app.core.redis import get_redis
from app.core.limiter import limiter
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.usage import UsageReportRequest, UsageReportResponse
from app.services import usage_service

router = APIRouter()


@router.post("/report", response_model=UsageReportResponse)
@limiter.limit("20/minute")
async def report_usage(
    request: Request,
    body: UsageReportRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    return await usage_service.process_usage_report(
        db, redis, current_user.id, body, current_user.discipline_mode, current_user.timezone
    )
