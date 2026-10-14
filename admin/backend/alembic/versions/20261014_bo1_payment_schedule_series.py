"""Group generated organization payment schedule entries into series."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261014_bo1"
down_revision: Union[str, Sequence[str], None] = "20261002_03"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("organization_payment_schedule") as batch_op:
        batch_op.add_column(sa.Column("series_id", sa.String(length=36), nullable=True))
    op.create_index("ix_organization_payment_schedule_series_id", "organization_payment_schedule", ["series_id"])


def downgrade() -> None:
    op.drop_index("ix_organization_payment_schedule_series_id", table_name="organization_payment_schedule")
    with op.batch_alter_table("organization_payment_schedule") as batch_op:
        batch_op.drop_column("series_id")
