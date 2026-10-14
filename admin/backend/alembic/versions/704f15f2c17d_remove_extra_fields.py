"""remove_extra_fields

Revision ID: 704f15f2c17d
Revises: 98eee08e983c
Create Date: 2026-04-17 11:49:37.952052

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '704f15f2c17d'
down_revision: Union[str, Sequence[str], None] = '98eee08e983c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table('events', schema=None) as batch_op:
        batch_op.alter_column('facility_code',
                   existing_type=sa.VARCHAR(),
                   nullable=True)
        batch_op.drop_column('performers')
        batch_op.drop_column('end_time')


def downgrade() -> None:
    """Downgrade schema."""
    op.add_column('events', sa.Column('end_time', sa.TIME(), nullable=True))
    op.add_column('events', sa.Column('performers', sa.TEXT(), nullable=True))
    op.alter_column('events', 'facility_code',
               existing_type=sa.VARCHAR(),
               nullable=False)
