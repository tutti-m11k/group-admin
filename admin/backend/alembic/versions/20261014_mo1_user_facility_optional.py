"""Allow performer accounts without a facility (users.facility_code nullable)."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261014_mo1"
down_revision: Union[str, Sequence[str], None] = "20261002_03"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.alter_column("facility_code", existing_type=sa.String(), nullable=True)


def downgrade() -> None:
    # Konta bez placówki nie mają odpowiednika w starym schemacie; pusty kod
    # zachowuje je zamiast kasować.
    op.execute("UPDATE users SET facility_code = '' WHERE facility_code IS NULL")
    with op.batch_alter_table("users") as batch_op:
        batch_op.alter_column("facility_code", existing_type=sa.String(), nullable=False)
