"""add_facility_installments

Revision ID: 20260805_01
Revises: 20260804_01
Create Date: 2026-08-05 00:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '20260805_01'
down_revision: Union[str, Sequence[str], None] = '20260804_01'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(table: str) -> bool:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    return table in insp.get_table_names()


def upgrade() -> None:
    if not _table_exists('facility_installments'):
        op.create_table(
            'facility_installments',
            sa.Column('id', sa.Integer(), primary_key=True, index=True),
            sa.Column('facility_id', sa.Integer(), nullable=False),
            sa.Column('amount', sa.Float(), nullable=False),
            sa.Column('due_date', sa.Date(), nullable=False),
            sa.Column('paid', sa.Boolean(), nullable=False, server_default=sa.text('false')),
            sa.Column('paid_at', sa.DateTime(timezone=True), nullable=True),
            sa.Column('note', sa.String(), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP')),
            sa.ForeignKeyConstraint(['facility_id'], ['facilities.id'], ondelete='CASCADE'),
        )


def downgrade() -> None:
    op.drop_table('facility_installments')
