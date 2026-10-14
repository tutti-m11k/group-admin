"""add_angry_instruments_preset_bg

Revision ID: 20260820_01
Revises: 20260805_02
Create Date: 2026-08-20 15:38:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '20260820_01'
down_revision: Union[str, Sequence[str], None] = '20260805_02'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _column_exists(table: str, column: str) -> bool:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    if table not in insp.get_table_names():
        return False
    columns = [c['name'] for c in insp.get_columns(table)]
    return column in columns


def _table_exists(table: str) -> bool:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    return table in insp.get_table_names()


def upgrade() -> None:
    if _table_exists('angry_instruments_levels'):
        if not _column_exists('angry_instruments_levels', 'grid_preset'):
            op.add_column('angry_instruments_levels', sa.Column('grid_preset', sa.String(length=10), nullable=True, server_default='M'))
        if not _column_exists('angry_instruments_levels', 'background_url'):
            op.add_column('angry_instruments_levels', sa.Column('background_url', sa.String(length=500), nullable=True))



def downgrade() -> None:
    if _column_exists('angry_instruments_levels', 'grid_preset'):
        op.drop_column('angry_instruments_levels', 'grid_preset')
    if _column_exists('angry_instruments_levels', 'background_url'):
        op.drop_column('angry_instruments_levels', 'background_url')
