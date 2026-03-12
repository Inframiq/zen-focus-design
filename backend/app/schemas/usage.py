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


class InterventionDecision(BaseModel):
    should_intervene: bool
    urgency: Literal["none", "gentle", "firm"]
    notification_title: str
    notification_body: str
    coach_preload_message: str
    conversation_id: uuid.UUID | None = None


class UsageReportResponse(BaseModel):
    report_id: uuid.UUID
    intervention: InterventionDecision
