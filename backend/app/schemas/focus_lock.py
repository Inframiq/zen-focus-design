import json
import uuid
from datetime import datetime
from pydantic import BaseModel, Field, field_validator

from app.schemas.types import UnlockReason


class LockRequest(BaseModel):
    apps: list[str] = Field(
        default=["com.instagram.android", "com.zhiliaoapp.musically",
                 "com.facebook.katana", "com.twitter.android",
                 "com.reddit.frontpage", "com.google.android.youtube"],
        min_length=1,
        description="Package names to block. Defaults to all social apps."
    )
    duration_minutes: int = Field(ge=5, le=480)  # 5 min to 8 hours

    @field_validator("apps")
    @classmethod
    def fits_the_column(cls, v: list[str]) -> list[str]:
        if len(json.dumps(v)) > 2000:
            raise ValueError("Too many apps")
        return v


class UnlockRequest(BaseModel):
    reason: UnlockReason | None = None


class LockSuggestion(BaseModel):
    ask: bool
    suggested_duration_minutes: int = 30
    apps: list[str] = []
    ask_message: str = ""


class LockResponse(BaseModel):
    id: uuid.UUID
    locked_apps: list[str]
    duration_minutes: int
    started_at: datetime
    ends_at: datetime
    is_active: bool
    time_remaining_seconds: int
    unlocked_early: bool
    unlock_reason: str | None

    model_config = {"from_attributes": True}


class ValidateUnlockRequest(BaseModel):
    reason: UnlockReason
    locked_apps: list[str] = []
    minutes_elapsed: int = 0
    duration_minutes: int = 0


class ValidateUnlockResponse(BaseModel):
    approved: bool
    message: str


class LockHistoryItem(BaseModel):
    id: uuid.UUID
    locked_apps: list[str]
    duration_minutes: int
    started_at: datetime
    ends_at: datetime
    unlocked_early: bool
    time_remaining_seconds: int

    model_config = {"from_attributes": True}
