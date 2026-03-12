"""Add personal profile fields to users table

Revision ID: 0006
Revises: 0005
Create Date: 2026-03-13
"""
from alembic import op
import sqlalchemy as sa

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("age", sa.Integer, nullable=True))
    op.add_column("users", sa.Column("gender", sa.String(20), nullable=True))
    op.add_column("users", sa.Column("occupation", sa.String(100), nullable=True))
    op.add_column("users", sa.Column("work_start_time", sa.String(5), nullable=True))
    op.add_column("users", sa.Column("work_end_time", sa.String(5), nullable=True))
    op.add_column("users", sa.Column("daily_focus_goal", sa.Integer, nullable=True))
    op.add_column("users", sa.Column("onboarding_complete", sa.Boolean,
                                     nullable=False, server_default="false"))


def downgrade():
    op.drop_column("users", "age")
    op.drop_column("users", "gender")
    op.drop_column("users", "occupation")
    op.drop_column("users", "work_start_time")
    op.drop_column("users", "work_end_time")
    op.drop_column("users", "daily_focus_goal")
    op.drop_column("users", "onboarding_complete")
