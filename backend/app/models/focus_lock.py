import uuid
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, Integer, Boolean, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID, ARRAY

from app.core.database import Base


class FocusLock(Base):
    __tablename__ = "focus_locks"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    # JSON-encoded list of package names to block e.g. ["com.instagram.android"]
    locked_apps: Mapped[str] = mapped_column(String(2000), nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    unlocked_early: Mapped[bool] = mapped_column(Boolean, default=False)
    unlock_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    user: Mapped["User"] = relationship(lazy="select")

    @property
    def is_active(self) -> bool:
        if self.unlocked_early:
            return False
        return self.ends_at > datetime.now(timezone.utc)

    @property
    def time_remaining_seconds(self) -> int:
        if not self.is_active:
            return 0
        return max(0, int((self.ends_at - datetime.now(timezone.utc)).total_seconds()))

    def apps_list(self) -> list[str]:
        import json
        try:
            return json.loads(self.locked_apps)
        except Exception:
            return []
