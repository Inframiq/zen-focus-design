import uuid
from datetime import date, datetime, timezone
from sqlalchemy import Date, DateTime, Integer, Float, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base


class AttentionScore(Base):
    __tablename__ = "attention_scores"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    calculation_date: Mapped[date] = mapped_column(Date, nullable=False)
    total_score: Mapped[int] = mapped_column(Integer, nullable=False)
    focus_component: Mapped[float] = mapped_column(Float, default=0.0)
    habit_component: Mapped[float] = mapped_column(Float, default=0.0)
    distraction_component: Mapped[float] = mapped_column(Float, default=0.0)
    focus_minutes: Mapped[int] = mapped_column(Integer, default=0)
    habits_completed: Mapped[int] = mapped_column(Integer, default=0)
    habits_total: Mapped[int] = mapped_column(Integer, default=0)
    distraction_count: Mapped[int] = mapped_column(Integer, default=0)
    calculated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint("user_id", "calculation_date", name="uq_attention_score_daily"),
    )

    user: Mapped["User"] = relationship(back_populates="attention_scores")
