import uuid
from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class AppUsageDelta(BaseModel):
    package_name: str = Field(max_length=200)
    app_label: str = Field(max_length=200)
    foreground_minutes: float = Field(ge=0, le=1440, allow_inf_nan=False)
    is_social: bool


class UsageReportRequest(BaseModel):
    platform: Literal["android", "ios"]
    reported_at: datetime
    window_minutes: int = Field(default=5, ge=1, le=1440)
    apps: list[AppUsageDelta] = Field(default=[], max_length=100)


class LockSuggestion(BaseModel):
    ask: bool
    suggested_duration_minutes: int = 30
    apps: list[str] = []
    ask_message: str = ""


class InterventionDecision(BaseModel):
    should_intervene: bool
    urgency: Literal["none", "gentle", "firm"]
    notification_title: str
    notification_body: str
    coach_preload_message: str
    conversation_id: uuid.UUID | None = None
    lock_suggestion: LockSuggestion = LockSuggestion(ask=False)


class UsageReportResponse(BaseModel):
    report_id: uuid.UUID
    intervention: InterventionDecision
