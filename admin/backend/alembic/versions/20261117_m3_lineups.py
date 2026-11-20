"""Składy sekcji na wydarzenie i ich członkowie."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261117_m3"
down_revision: Union[str, Sequence[str], None] = "20261117_m2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "lineup_sections",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "section_id",
            sa.Integer(),
            sa.ForeignKey("institution_sections.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="draft"),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column(
            "submitted_by_staff_id",
            sa.Integer(),
            sa.ForeignKey("institution_staff.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "approved_by_staff_id",
            sa.Integer(),
            sa.ForeignKey("institution_staff.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("event_id", "section_id", name="uq_lineup_section"),
    )
    op.create_index("ix_lineup_sections_event_id", "lineup_sections", ["event_id"])
    op.create_index("ix_lineup_sections_section_id", "lineup_sections", ["section_id"])

    op.create_table(
        "lineup_members",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "lineup_section_id",
            sa.Integer(),
            sa.ForeignKey("lineup_sections.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "staff_id",
            sa.Integer(),
            sa.ForeignKey("institution_staff.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("seat", sa.Integer(), nullable=False, server_default="0"),
        sa.UniqueConstraint("lineup_section_id", "staff_id", name="uq_lineup_member"),
    )
    op.create_index("ix_lineup_members_lineup_section_id", "lineup_members", ["lineup_section_id"])
    op.create_index("ix_lineup_members_staff_id", "lineup_members", ["staff_id"])

    op.execute(
        """
        INSERT INTO lineup_sections (event_id, section_id, status)
        SELECT event_id, section_id, 'draft' FROM event_section_requirements WHERE required_count > 0
        """
    )


def downgrade() -> None:
    op.drop_index("ix_lineup_members_staff_id", table_name="lineup_members")
    op.drop_index("ix_lineup_members_lineup_section_id", table_name="lineup_members")
    op.drop_table("lineup_members")
    op.drop_index("ix_lineup_sections_section_id", table_name="lineup_sections")
    op.drop_index("ix_lineup_sections_event_id", table_name="lineup_sections")
    op.drop_table("lineup_sections")
