import uuid
from datetime import datetime
from pydantic import BaseModel, Field


class LockRequest(BaseModel):
    apps: list[str] = Field(
        default=["com.instagram.android", "com.zhiliaoapp.musically",
                 "com.facebook.katana", "com.twitter.android",
                 "com.reddit.frontpage", "com.google.android.youtube"],
        description="Package names to block. Defaults to all social apps."
    )
    duration_minutes: int = Field(ge=5, le=480)  # 5 min to 8 hours


class UnlockRequest(BaseModel):
    reason: str | None = None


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
    reason: str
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
