from pydantic import BaseModel


class RegisterTokenRequest(BaseModel):
    fcm_token: str


class NotificationPreferencesResponse(BaseModel):
    morning_reminder: bool
    morning_time: str
    evening_reminder: bool
    evening_time: str
    streak_alerts: bool
    achievement_alerts: bool

    model_config = {"from_attributes": True}


class UpdatePreferencesRequest(BaseModel):
    morning_reminder: bool | None = None
    morning_time: str | None = None
    evening_reminder: bool | None = None
    evening_time: str | None = None
    streak_alerts: bool | None = None
    achievement_alerts: bool | None = None
