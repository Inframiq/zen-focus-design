from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.notification import RegisterTokenRequest, NotificationPreferencesResponse, UpdatePreferencesRequest
from app.services import notification_service

router = APIRouter()


@router.post("/token", status_code=204)
async def register_token(
    body: RegisterTokenRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    current_user.fcm_token = body.fcm_token
    await db.commit()


@router.get("/preferences", response_model=NotificationPreferencesResponse)
async def get_preferences(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await notification_service.get_or_create_preferences(db, current_user.id)


@router.put("/preferences", response_model=NotificationPreferencesResponse)
async def update_preferences(
    body: UpdatePreferencesRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await notification_service.update_preferences(
        db, current_user.id, body.model_dump(exclude_none=True)
    )
