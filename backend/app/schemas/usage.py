import uuid
from datetime import datetime
from typing import Literal
from pydantic import BaseModel


class AppUsageDelta(BaseModel):
    package_name: str
    app_label: str
    foreground_minutes: float
    is_social: bool


class UsageReportRequest(BaseModel):
    platform: Literal["android", "ios"]
    reported_at: datetime
    window_minutes: int = 5
    apps: list[AppUsageDelta] = []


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
