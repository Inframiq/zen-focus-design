import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr
from typing import Literal


class UserResponse(BaseModel):
    id: uuid.UUID
    email: EmailStr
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
    display_name: str | None = None
    timezone: str | None = None
    discipline_mode: Literal["gentle", "balanced", "strict"] | None = None
    fcm_token: str | None = None
    age: int | None = None
    gender: str | None = None
    occupation: str | None = None
    work_start_time: str | None = None
    work_end_time: str | None = None
    daily_focus_goal: int | None = None
    onboarding_complete: bool | None = None
