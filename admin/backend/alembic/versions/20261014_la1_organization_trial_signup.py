"""Add trial end date and signup source to organizations (landing self-signup)."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261014_la1"
down_revision: Union[str, Sequence[str], None] = "20261002_03"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("organizations", sa.Column("trial_ends_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("organizations", sa.Column("signup_source", sa.String(length=40), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("organizations") as batch_op:
        batch_op.drop_column("signup_source")
        batch_op.drop_column("trial_ends_at")
