import uuid
from datetime import datetime
from pydantic import BaseModel, Field

from app.schemas.types import Name


class CreateHabitRequest(BaseModel):
    name: Name
    description: str | None = Field(default=None, max_length=500)
    icon: str | None = Field(default=None, max_length=50)


class UpdateHabitRequest(BaseModel):
    name: Name | None = None
    description: str | None = Field(default=None, max_length=500)
    icon: str | None = Field(default=None, max_length=50)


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


class SyncedHabit(BaseModel):
    client_id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=100)
    icon: str | None = Field(default=None, max_length=50)
    done: bool


class SyncHabitsRequest(BaseModel):
    habits: list[SyncedHabit] = Field(max_length=100)


class SyncHabitsResponse(BaseModel):
    completed: int
    total: int
