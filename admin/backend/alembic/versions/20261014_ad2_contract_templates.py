"""Contracts generated from organization document templates (template id/version, HTML snapshot)."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261014_ad2"
down_revision: Union[str, Sequence[str], None] = "20261014_ad1"
branch_labels: Union[str, Sequence[str], None] = None
# Klucz obcy wskazuje tabelę document_templates z gałęzi Backoffice.
depends_on: Union[str, Sequence[str], None] = "20261014_bo4"


def upgrade() -> None:
    with op.batch_alter_table("contracts") as batch:
        batch.add_column(sa.Column("template_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("template_version", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("content_html", sa.Text(), nullable=True))
        batch.create_foreign_key("fk_contracts_template_id", "document_templates", ["template_id"], ["id"], ondelete="SET NULL")
        batch.create_index("ix_contracts_template_id", ["template_id"])


def downgrade() -> None:
    with op.batch_alter_table("contracts") as batch:
        batch.drop_index("ix_contracts_template_id")
        batch.drop_constraint("fk_contracts_template_id", type_="foreignkey")
        batch.drop_column("content_html")
        batch.drop_column("template_version")
        batch.drop_column("template_id")
