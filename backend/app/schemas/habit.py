import uuid
from datetime import datetime
from pydantic import BaseModel


class CreateHabitRequest(BaseModel):
    name: str
    description: str | None = None
    icon: str | None = None


class UpdateHabitRequest(BaseModel):
    name: str | None = None
    description: str | None = None
    icon: str | None = None


class HabitResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    description: str | None
    icon: str | None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class HabitWithStatus(HabitResponse):
    completed_today: bool
    streak: int = 0
