"""Assign legacy facilities and their dependent data to organizations."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261002_01"
down_revision: Union[str, Sequence[str], None] = "20261001_02"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("facilities") as batch_op:
        batch_op.add_column(sa.Column("organization_id", sa.Integer(), nullable=True))
        batch_op.create_index("ix_facilities_organization_id", ["organization_id"], unique=False)
        batch_op.create_foreign_key(
            "fk_facilities_organization_id_organizations",
            "organizations",
            ["organization_id"],
            ["id"],
            ondelete="SET NULL",
        )
    with op.batch_alter_table("announcements") as batch_op:
        batch_op.add_column(sa.Column("organization_id", sa.Integer(), nullable=True))
        batch_op.create_index("ix_announcements_organization_id", ["organization_id"], unique=False)
        batch_op.create_foreign_key(
            "fk_announcements_organization_id_organizations",
            "organizations",
            ["organization_id"],
            ["id"],
            ondelete="CASCADE",
        )


def downgrade() -> None:
    with op.batch_alter_table("announcements") as batch_op:
        batch_op.drop_constraint("fk_announcements_organization_id_organizations", type_="foreignkey")
        batch_op.drop_index("ix_announcements_organization_id")
        batch_op.drop_column("organization_id")
    with op.batch_alter_table("facilities") as batch_op:
        batch_op.drop_constraint("fk_facilities_organization_id_organizations", type_="foreignkey")
        batch_op.drop_index("ix_facilities_organization_id")
        batch_op.drop_column("organization_id")
