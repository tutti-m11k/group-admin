"""add mobile app versions table

Revision ID: 20240918_01
Revises: 
Create Date: 2024-09-18 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "20240918_01"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "mobile_app_versions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("platform", sa.String(length=20), nullable=False),
        sa.Column("latest_version", sa.String(length=50), nullable=False),
        sa.Column("store_url", sa.String(length=255), nullable=True),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.UniqueConstraint("platform"),
    )


def downgrade() -> None:
    op.drop_table("mobile_app_versions")
