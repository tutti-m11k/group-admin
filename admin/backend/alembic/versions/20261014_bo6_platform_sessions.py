"""Backoffice sessions with rotating refresh tokens."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261014_bo6"
down_revision: Union[str, Sequence[str], None] = "20261014_bo5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "platform_sessions",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_refreshed_at", sa.DateTime(timezone=True)),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_platform_sessions_admin_id", "platform_sessions", ["admin_id"])
    op.create_table(
        "platform_refresh_tokens",
        sa.Column("jti", sa.String(length=36), primary_key=True),
        sa.Column("session_id", sa.String(length=36), sa.ForeignKey("platform_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_platform_refresh_tokens_session_id", "platform_refresh_tokens", ["session_id"])


def downgrade() -> None:
    op.drop_table("platform_refresh_tokens")
    op.drop_table("platform_sessions")
