import uuid
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, Boolean, ForeignKey, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base


class Subscription(Base):
    __tablename__ = "subscriptions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False, unique=True, index=True,
    )
    plan_type: Mapped[str] = mapped_column(String(20), nullable=False, default="free")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    start_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    end_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Payment provider info (Stripe / Apple IAP / Google Play)
    payment_provider: Mapped[str | None] = mapped_column(String(20), nullable=True)
    payment_provider_id: Mapped[str | None] = mapped_column(String(255), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        CheckConstraint(
            "plan_type IN ('free', 'pro_monthly', 'pro_annual')",
            name="ck_subscription_plan_type",
        ),
        CheckConstraint(
            "status IN ('active', 'cancelled', 'expired', 'past_due')",
            name="ck_subscription_status",
        ),
    )

    user: Mapped["User"] = relationship(back_populates="subscription")

    @property
    def is_pro(self) -> bool:
        if self.plan_type == "free":
            return False
        in_paid_period = self.end_date is not None and self.end_date > datetime.now(timezone.utc)
        if self.status == "active":
            return self.end_date is None or in_paid_period
        # Cancelling stops renewal; the period already paid for stays usable.
        return self.status == "cancelled" and in_paid_period
