"""add_event_fields_v3

Revision ID: 98eee08e983c
Revises: 20260417_02
Create Date: 2026-04-17 11:37:54.943092

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '98eee08e983c'
down_revision: Union[str, Sequence[str], None] = '20260417_02'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def _column_exists(table: str, column: str) -> bool:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    columns = [c['name'] for c in insp.get_columns(table)]
    return column in columns

def upgrade() -> None:
    """Upgrade schema safely."""
    if not _column_exists('events', 'end_time'):
        op.add_column('events', sa.Column('end_time', sa.Time(), nullable=True))
    if not _column_exists('events', 'program'):
        op.add_column('events', sa.Column('program', sa.Text(), nullable=True))
    if not _column_exists('events', 'performers'):
        op.add_column('events', sa.Column('performers', sa.Text(), nullable=True))
    try:
        op.alter_column('events', 'facility_code',
                   existing_type=sa.VARCHAR(),
                   nullable=True)
    except Exception:
        pass

def downgrade() -> None:
    """Downgrade schema."""
    pass
