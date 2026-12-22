import uuid
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, Integer, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    # id is set from the Supabase user UUID — not auto-generated
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    timezone: Mapped[str] = mapped_column(String(50), default="UTC")
    discipline_mode: Mapped[str] = mapped_column(String(10), default="balanced")
    fcm_token: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Personal profile — collected during onboarding
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(20), nullable=True)
    occupation: Mapped[str | None] = mapped_column(String(100), nullable=True)
    work_start_time: Mapped[str | None] = mapped_column(String(5), nullable=True)   # HH:MM
    work_end_time: Mapped[str | None] = mapped_column(String(5), nullable=True)     # HH:MM
    daily_focus_goal: Mapped[int | None] = mapped_column(Integer, nullable=True)    # hours/day
    onboarding_complete: Mapped[bool] = mapped_column(default=False)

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
            "discipline_mode IN ('gentle', 'balanced', 'strict')",
            name="ck_discipline_mode",
        ),
    )

    # passive_deletes: the database's ON DELETE CASCADE removes these rows.
    focus_sessions: Mapped[list["FocusSession"]] = relationship(
        back_populates="user", lazy="select", cascade="all, delete-orphan", passive_deletes=True
    )
    habits: Mapped[list["Habit"]] = relationship(
        back_populates="user", lazy="select", cascade="all, delete-orphan", passive_deletes=True
    )
    attention_scores: Mapped[list["AttentionScore"]] = relationship(
        back_populates="user", lazy="select", cascade="all, delete-orphan", passive_deletes=True
    )
    reflections: Mapped[list["Reflection"]] = relationship(
        back_populates="user", lazy="select", cascade="all, delete-orphan", passive_deletes=True
    )
    notification_preferences: Mapped["NotificationPreferences | None"] = relationship(
        back_populates="user", lazy="select", uselist=False,
        cascade="all, delete-orphan", passive_deletes=True,
    )
    subscription: Mapped["Subscription | None"] = relationship(
        back_populates="user", lazy="select", uselist=False,
        cascade="all, delete-orphan", passive_deletes=True,
    )
