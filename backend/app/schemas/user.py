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
    created_at: datetime

    model_config = {"from_attributes": True}


class UpdateUserRequest(BaseModel):
    display_name: str | None = None
    timezone: str | None = None
    discipline_mode: Literal["gentle", "balanced", "strict"] | None = None
    fcm_token: str | None = None
