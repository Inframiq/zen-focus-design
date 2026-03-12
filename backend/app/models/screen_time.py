import uuid
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, Float, Integer, Boolean, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base


class ScreenTimeReport(Base):
    __tablename__ = "screen_time_reports"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    platform: Mapped[str] = mapped_column(String(10), nullable=False)  # "android" | "ios"
    reported_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    window_minutes: Mapped[int] = mapped_column(Integer, default=5)
    total_social_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    entries: Mapped[list["AppUsageEntry"]] = relationship(back_populates="report", lazy="select")


class AppUsageEntry(Base):
    __tablename__ = "app_usage_entries"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    report_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("screen_time_reports.id", ondelete="CASCADE"), nullable=False)
    package_name: Mapped[str] = mapped_column(String(200), nullable=False)
    app_label: Mapped[str] = mapped_column(String(200), nullable=False)
    foreground_minutes: Mapped[float] = mapped_column(Float, nullable=False)
    is_social: Mapped[bool] = mapped_column(Boolean, default=False)

    report: Mapped["ScreenTimeReport"] = relationship(back_populates="entries")
