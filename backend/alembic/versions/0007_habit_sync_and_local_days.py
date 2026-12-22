"""Habit sync from the phone, and completions keyed by the user's local day

Revision ID: 0007
Revises: 0006
"""
from alembic import op
import sqlalchemy as sa


revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("habits", sa.Column("client_id", sa.String(64), nullable=True))
    op.create_unique_constraint("uq_habit_client_id", "habits", ["user_id", "client_id"])

    op.add_column("habit_logs", sa.Column("completed_on", sa.Date, nullable=True))
    op.execute("UPDATE habit_logs SET completed_on = (completed_at AT TIME ZONE 'UTC')::date")
    op.alter_column("habit_logs", "completed_on", nullable=False)
    op.execute("DROP INDEX uq_habit_log_daily")
    op.create_unique_constraint("uq_habit_log_day", "habit_logs", ["habit_id", "completed_on"])


def downgrade():
    op.drop_constraint("uq_habit_log_day", "habit_logs")
    op.execute("""
        CREATE UNIQUE INDEX uq_habit_log_daily
        ON habit_logs (habit_id, user_id, DATE(completed_at AT TIME ZONE 'UTC'))
    """)
    op.drop_column("habit_logs", "completed_on")
    op.drop_constraint("uq_habit_client_id", "habits")
    op.drop_column("habits", "client_id")
