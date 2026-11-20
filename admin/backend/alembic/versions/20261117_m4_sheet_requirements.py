"""Wymagania nutowe utworów i przypięcie nut do sekcji oraz utworu."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261117_m4"
down_revision: Union[str, Sequence[str], None] = "20261117_m3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "event_sheet_requirements",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "program_item_id",
            sa.Integer(),
            sa.ForeignKey("event_program_items.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "section_id",
            sa.Integer(),
            sa.ForeignKey("institution_sections.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("parts_count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="missing"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("program_item_id", "section_id", name="uq_sheet_requirement"),
    )
    op.create_index("ix_event_sheet_requirements_event_id", "event_sheet_requirements", ["event_id"])
    op.create_index("ix_event_sheet_requirements_program_item_id", "event_sheet_requirements", ["program_item_id"])
    op.create_index("ix_event_sheet_requirements_section_id", "event_sheet_requirements", ["section_id"])

    with op.batch_alter_table("production_materials") as batch:
        batch.add_column(sa.Column("section_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("program_item_id", sa.Integer(), nullable=True))
        batch.create_foreign_key(
            "fk_production_materials_section_id", "institution_sections", ["section_id"], ["id"], ondelete="SET NULL"
        )
        batch.create_foreign_key(
            "fk_production_materials_program_item_id",
            "event_program_items",
            ["program_item_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch.create_index("ix_production_materials_section_id", ["section_id"])
        batch.create_index("ix_production_materials_program_item_id", ["program_item_id"])


def downgrade() -> None:
    with op.batch_alter_table("production_materials") as batch:
        batch.drop_index("ix_production_materials_program_item_id")
        batch.drop_index("ix_production_materials_section_id")
        batch.drop_constraint("fk_production_materials_program_item_id", type_="foreignkey")
        batch.drop_constraint("fk_production_materials_section_id", type_="foreignkey")
        batch.drop_column("program_item_id")
        batch.drop_column("section_id")
    op.drop_index("ix_event_sheet_requirements_section_id", table_name="event_sheet_requirements")
    op.drop_index("ix_event_sheet_requirements_program_item_id", table_name="event_sheet_requirements")
    op.drop_index("ix_event_sheet_requirements_event_id", table_name="event_sheet_requirements")
    op.drop_table("event_sheet_requirements")
