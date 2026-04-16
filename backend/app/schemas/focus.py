import uuid
from datetime import datetime
from pydantic import BaseModel
from typing import Literal


class StartSessionRequest(BaseModel):
    planned_duration: int  # minutes


class LogSessionRequest(BaseModel):
    duration_minutes: int  # actual completed duration


class EndSessionRequest(BaseModel):
    session_id: uuid.UUID
    status: Literal["completed", "abandoned"] = "completed"


class DistractionRequest(BaseModel):
    session_id: uuid.UUID


class FocusSessionResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    planned_duration: int
    actual_duration: int | None
    distraction_count: int
    status: str
    started_at: datetime
    ended_at: datetime | None

    model_config = {"from_attributes": True}
