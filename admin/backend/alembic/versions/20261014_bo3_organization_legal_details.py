"""Add legal details used by B2B service contracts to organizations."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261014_bo3"
down_revision: Union[str, Sequence[str], None] = "20261014_bo2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("organizations", sa.Column("legal_name", sa.String(length=255), nullable=True))
    op.add_column("organizations", sa.Column("tax_id", sa.String(length=20), nullable=True))
    op.add_column("organizations", sa.Column("address_line", sa.String(length=255), nullable=True))
    op.add_column("organizations", sa.Column("postal_code", sa.String(length=12), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("organizations") as batch_op:
        batch_op.drop_column("postal_code")
        batch_op.drop_column("address_line")
        batch_op.drop_column("tax_id")
        batch_op.drop_column("legal_name")
