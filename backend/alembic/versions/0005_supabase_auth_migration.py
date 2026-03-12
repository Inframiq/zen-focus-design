"""Migrate to Supabase Auth

Revision ID: 0005
Revises: 0004
Create Date: 2026-03-12

Changes:
- Remove hashed_password from users (Supabase owns authentication)
- Drop refresh_tokens table (Supabase manages refresh tokens)
- Remove server_default UUID generation from users.id (set by Supabase)
- Remove passlib / bcrypt dependency path
"""
from alembic import op
import sqlalchemy as sa


revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade():
    # 1. Drop hashed_password column — Supabase owns passwords now
    op.drop_column("users", "hashed_password")

    # 2. Drop refresh_tokens table — Supabase manages refresh tokens
    op.drop_table("refresh_tokens")

    # 3. Remove server_default UUID generation from users.id
    #    (id is now set explicitly from the Supabase user UUID)
    op.alter_column(
        "users", "id",
        server_default=None,
        existing_type=sa.dialects.postgresql.UUID(as_uuid=True),
        existing_nullable=False,
    )


def downgrade():
    # Restore hashed_password (nullable so existing rows aren't broken)
    op.add_column(
        "users",
        sa.Column("hashed_password", sa.String(255), nullable=True),
    )

    # Restore refresh_tokens table
    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.dialects.postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", sa.dialects.postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("revoked", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
    )
