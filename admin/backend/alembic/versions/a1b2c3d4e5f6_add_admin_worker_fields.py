"""add_admin_worker_fields

Revision ID: a1b2c3d4e5f6
Revises: 98eee08e983c
Create Date: 2026-04-17 13:03:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, Sequence[str], None] = '704f15f2c17d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('admins', sa.Column('name', sa.String(), nullable=True))
    op.add_column('admins', sa.Column('city', sa.String(), nullable=True))
    op.add_column('admins', sa.Column('role', sa.String(), nullable=False, server_default='superadmin'))


def downgrade() -> None:
    op.drop_column('admins', 'role')
    op.drop_column('admins', 'city')
    op.drop_column('admins', 'name')
