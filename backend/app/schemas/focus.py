import uuid
from datetime import datetime, timezone
from pydantic import AwareDatetime, BaseModel, Field
from typing import Literal


class StartSessionRequest(BaseModel):
    planned_duration: int = Field(ge=1, le=1440)  # minutes


class LogSessionRequest(BaseModel):
    duration_minutes: int = Field(ge=1, le=1440)  # actual completed duration
    # When it finished, for sessions sent late. Sending the same one twice is harmless.
    ended_at: AwareDatetime | None = Field(default=None, ge=datetime(2025, 1, 1, tzinfo=timezone.utc))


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
