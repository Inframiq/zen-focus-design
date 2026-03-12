"""Add focus_locks table

Revision ID: 0004
Revises: 0003
Create Date: 2026-03-12
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "focus_locks",
        sa.Column("id", UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", UUID(as_uuid=True),
                  sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("locked_apps", sa.String(2000), nullable=False),
        sa.Column("duration_minutes", sa.Integer, nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("unlocked_early", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("unlock_reason", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
    )
    op.create_index("ix_focus_locks_user_id", "focus_locks", ["user_id"])
    op.create_index("ix_focus_locks_user_active", "focus_locks",
                    ["user_id", "ends_at"],
                    postgresql_where=sa.text("unlocked_early = false"))


def downgrade():
    op.drop_table("focus_locks")
