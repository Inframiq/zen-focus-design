from datetime import date
from fastapi import APIRouter, Depends, Query, HTTPException, status
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.features import within_daily_ai_budget
from app.core.redis import get_redis
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.reflection import CreateReflectionRequest, ReflectionResponse
from app.services import reflection_service
from app.utils.pagination import PaginatedResponse

router = APIRouter()
MAX_INSIGHTS = 5  # per user and day


@router.post("", response_model=ReflectionResponse, status_code=201)
async def create_reflection(
    body: CreateReflectionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    with_insight = await within_daily_ai_budget(current_user.id, "reflection", MAX_INSIGHTS, redis)
    return await reflection_service.create_reflection(
        db, current_user.id, body.reflection_date,
        body.mood_score, body.energy_level,
        body.wins, body.challenges, body.intentions, with_insight,
    )


@router.get("", response_model=PaginatedResponse[ReflectionResponse])
async def list_reflections(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    reflections, total = await reflection_service.get_reflections(db, current_user.id, page, page_size)
    return PaginatedResponse.build(
        items=[ReflectionResponse.model_validate(r) for r in reflections],
        total=total, page=page, page_size=page_size,
    )


@router.get("/{reflection_date}", response_model=ReflectionResponse)
async def get_reflection(
    reflection_date: date,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    reflection = await reflection_service.get_reflection_by_date(db, current_user.id, reflection_date)
    if not reflection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reflection not found")
    return reflection
