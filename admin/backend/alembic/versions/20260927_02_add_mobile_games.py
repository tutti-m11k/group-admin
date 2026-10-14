"""add mobile game availability

Revision ID: 20260927_02
Revises: 20260927_01
Create Date: 2026-09-27 18:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20260927_02"
down_revision: Union[str, Sequence[str], None] = "20260927_01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    mobile_games = op.create_table(
        "mobile_games",
        sa.Column("id", sa.String(length=50), nullable=False),
        sa.Column("is_available", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )

    op.bulk_insert(
        mobile_games,
        [
            {"id": "memory", "is_available": True, "sort_order": 10},
            {"id": "angry_instruments", "is_available": False, "sort_order": 20},
            {"id": "sound_alchemy", "is_available": False, "sort_order": 30},
            {"id": "sky_symphony", "is_available": False, "sort_order": 40},
            {"id": "platformer", "is_available": False, "sort_order": 50},
        ],
    )


def downgrade() -> None:
    op.drop_table("mobile_games")
