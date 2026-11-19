"""Program wydarzenia i wymagania składu sekcji."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261117_m2"
down_revision: Union[str, Sequence[str], None] = "20261117_m1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "event_program_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("composer", sa.String(length=200), nullable=True),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("duration_min", sa.Integer(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_event_program_items_event_id", "event_program_items", ["event_id"])

    op.create_table(
        "event_section_requirements",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "section_id",
            sa.Integer(),
            sa.ForeignKey("institution_sections.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("required_count", sa.Integer(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("event_id", "section_id", name="uq_event_section_requirement"),
    )
    op.create_index("ix_event_section_requirements_event_id", "event_section_requirements", ["event_id"])
    op.create_index("ix_event_section_requirements_section_id", "event_section_requirements", ["section_id"])


def downgrade() -> None:
    op.drop_index("ix_event_section_requirements_section_id", table_name="event_section_requirements")
    op.drop_index("ix_event_section_requirements_event_id", table_name="event_section_requirements")
    op.drop_table("event_section_requirements")
    op.drop_index("ix_event_program_items_event_id", table_name="event_program_items")
    op.drop_table("event_program_items")
