import uuid
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    timezone: Mapped[str] = mapped_column(String(50), default="UTC")
    discipline_mode: Mapped[str] = mapped_column(String(10), default="balanced")
    fcm_token: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        CheckConstraint("discipline_mode IN ('gentle', 'balanced', 'strict')", name="ck_discipline_mode"),
    )

    focus_sessions: Mapped[list["FocusSession"]] = relationship(back_populates="user", lazy="select")
    habits: Mapped[list["Habit"]] = relationship(back_populates="user", lazy="select")
    attention_scores: Mapped[list["AttentionScore"]] = relationship(back_populates="user", lazy="select")
    reflections: Mapped[list["Reflection"]] = relationship(back_populates="user", lazy="select")
    refresh_tokens: Mapped[list["RefreshToken"]] = relationship(back_populates="user", lazy="select")
    notification_preferences: Mapped["NotificationPreferences | None"] = relationship(back_populates="user", lazy="select", uselist=False)
