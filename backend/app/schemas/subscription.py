import uuid
from datetime import datetime
from typing import Literal
from pydantic import BaseModel


class PlanFeatureItem(BaseModel):
    key: str
    label: str
    included: bool


class PlanResponse(BaseModel):
    id: str
    name: str
    tagline: str
    description: str
    price_monthly: float | None
    price_annual: float | None
    ai_messages_per_day: int | None  # None = unlimited
    features: list[PlanFeatureItem]


class SubscriptionResponse(BaseModel):
    id: uuid.UUID | None
    plan_type: Literal["free", "pro_monthly", "pro_annual"]
    status: str
    is_pro: bool
    start_date: datetime
    end_date: datetime | None
    cancelled_at: datetime | None
    ai_messages_used_today: int
    ai_messages_limit: int | None  # None = unlimited

    model_config = {"from_attributes": True}


class SubscribeRequest(BaseModel):
    plan_type: Literal["pro_monthly", "pro_annual"]
    payment_provider: Literal["stripe", "apple", "google"] | None = None
    payment_provider_id: str | None = None  # Stripe subscription ID / IAP receipt


class CancelRequest(BaseModel):
    reason: str | None = None


class UpgradePrompt(BaseModel):
    """Returned by gated endpoints to give Flutter a clear action path."""
    code: str
    message: str
    feature: str
    upgrade_hint: str
    plans_url: str = "/subscriptions/plans"
