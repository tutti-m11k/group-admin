"""v2_schema_extensions

Revision ID: 20260804_01
Revises: b2c3d4e5f6a7
Create Date: 2026-08-04 17:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '20260804_01'
down_revision: Union[str, Sequence[str], None] = 'b2c3d4e5f6a7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def _column_exists(table: str, column: str) -> bool:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    columns = [c['name'] for c in insp.get_columns(table)]
    return column in columns

def upgrade() -> None:
    # Facility columns
    for col, col_type in [
        ('coordinator_name', sa.String()),
        ('coordinator_phone', sa.String()),
        ('region', sa.String()),
        ('funnel_status', sa.String()),
        ('notes', sa.Text()),
        ('children_count', sa.Integer()),
        ('tours_count', sa.Integer()),
        ('unit_price', sa.Float()),
        ('total_price', sa.Float()),
        ('payment_plan', sa.String()),
        ('payment_method', sa.String()),
    ]:
        if not _column_exists('facilities', col):
            op.add_column('facilities', sa.Column(col, col_type, nullable=True))

    # Event columns
    if not _column_exists('events', 'departure_time'):
        op.add_column('events', sa.Column('departure_time', sa.Time(), nullable=True))
    if not _column_exists('events', 'topic_template_id'):
        op.add_column('events', sa.Column('topic_template_id', sa.Integer(), nullable=True))

def downgrade() -> None:
    pass
