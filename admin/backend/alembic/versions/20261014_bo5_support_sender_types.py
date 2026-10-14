"""Unify support message sender_type to the backoffice API values (MERCHANT/SUPERADMIN)."""

from typing import Sequence, Union

from alembic import op


revision: str = "20261014_bo5"
down_revision: Union[str, Sequence[str], None] = "20261014_bo4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("UPDATE support_messages SET sender_type = 'MERCHANT' WHERE sender_type = 'customer'")
    op.execute("UPDATE support_messages SET sender_type = 'SUPERADMIN' WHERE sender_type = 'agent'")


def downgrade() -> None:
    # Nieodwracalne bez utraty informacji: przed migracją oba warianty występowały równolegle.
    pass
