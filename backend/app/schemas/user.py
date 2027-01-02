import uuid
from datetime import datetime
from pydantic import BaseModel, Field, field_validator
from typing import Literal

from app.schemas.types import Name, PushToken, TimeOfDay
from app.utils.timezone import is_valid_timezone


class UserResponse(BaseModel):
    id: uuid.UUID
    email: str  # Supabase has checked it; a stricter check here would lock people out
    display_name: str
    timezone: str
    discipline_mode: Literal["gentle", "balanced", "strict"]
    age: int | None = None
    gender: str | None = None
    occupation: str | None = None
    work_start_time: str | None = None
    work_end_time: str | None = None
    daily_focus_goal: int | None = None
    onboarding_complete: bool = False
    created_at: datetime

    model_config = {"from_attributes": True}


class UpdateUserRequest(BaseModel):
    display_name: Name | None = None
    timezone: str | None = None
    discipline_mode: Literal["gentle", "balanced", "strict"] | None = None
    fcm_token: PushToken | None = None
    age: int | None = Field(default=None, ge=13, le=120)  # 13 as in the privacy policy
    gender: str | None = Field(default=None, max_length=20)
    occupation: str | None = Field(default=None, max_length=100)
    work_start_time: TimeOfDay | None = None
    work_end_time: TimeOfDay | None = None
    daily_focus_goal: int | None = Field(default=None, ge=1, le=24)
    onboarding_complete: bool | None = None

    @field_validator("timezone")
    @classmethod
    def known_timezone(cls, v: str | None) -> str | None:
        if v is not None and not is_valid_timezone(v):
            raise ValueError("Unknown timezone")
        return v
