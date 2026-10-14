"""Scala gałęzie migracji równoległych sesji roadmapy 2026-10 (mo, la, bo, ad).

Kolejne migracje mają down_revision = "20261014_merge01".
"""

from typing import Sequence, Union


revision: str = "20261014_merge01"
down_revision: Union[str, Sequence[str], None] = ("20261014_mo1", "20261014_la1", "20261014_bo6", "20261014_ad2")
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
