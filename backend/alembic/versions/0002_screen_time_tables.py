"""Add screen time tables

Revision ID: 0002
Revises: 0001
Create Date: 2026-03-12
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "screen_time_reports",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("platform", sa.String(10), nullable=False),
        sa.Column("reported_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("window_minutes", sa.Integer, nullable=False, server_default="5"),
        sa.Column("total_social_minutes", sa.Float, nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("NOW()")),
    )
    op.create_index("ix_screen_time_user_reported", "screen_time_reports", ["user_id", "reported_at"])

    op.create_table(
        "app_usage_entries",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("report_id", UUID(as_uuid=True), sa.ForeignKey("screen_time_reports.id", ondelete="CASCADE"), nullable=False),
        sa.Column("package_name", sa.String(200), nullable=False),
        sa.Column("app_label", sa.String(200), nullable=False),
        sa.Column("foreground_minutes", sa.Float, nullable=False),
        sa.Column("is_social", sa.Boolean, nullable=False, server_default="false"),
    )
    op.create_index("ix_app_usage_report", "app_usage_entries", ["report_id"])


def downgrade():
    op.drop_table("app_usage_entries")
    op.drop_table("screen_time_reports")
