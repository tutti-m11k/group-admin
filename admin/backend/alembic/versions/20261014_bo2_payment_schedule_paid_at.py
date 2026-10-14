"""Record when an organization payment schedule entry was paid."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261014_bo2"
down_revision: Union[str, Sequence[str], None] = "20261014_bo1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("organization_payment_schedule") as batch_op:
        batch_op.add_column(sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("organization_payment_schedule") as batch_op:
        batch_op.drop_column("paid_at")
