"""add event templates

Revision ID: 20260927_01
Revises: 20260820_01
Create Date: 2026-09-27 12:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20260927_01"
down_revision: Union[str, Sequence[str], None] = "20260820_01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "event_templates",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False, server_default="education"),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("program", sa.Text(), nullable=True),
        sa.Column("link", sa.String(length=500), nullable=True),
        sa.Column("default_start_time", sa.Time(), nullable=True),
        sa.Column("default_departure_time", sa.Time(), nullable=True),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"),
    )
    op.create_index(op.f("ix_event_templates_id"), "event_templates", ["id"], unique=False)
    op.create_index(op.f("ix_event_templates_name"), "event_templates", ["name"], unique=True)

    with op.batch_alter_table("events") as batch_op:
        batch_op.add_column(sa.Column("event_template_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            "fk_events_event_template_id",
            "event_templates",
            ["event_template_id"],
            ["id"],
            ondelete="SET NULL",
        )


def downgrade() -> None:
    with op.batch_alter_table("events") as batch_op:
        batch_op.drop_constraint("fk_events_event_template_id", type_="foreignkey")
        batch_op.drop_column("event_template_id")

    op.drop_index(op.f("ix_event_templates_name"), table_name="event_templates")
    op.drop_index(op.f("ix_event_templates_id"), table_name="event_templates")
    op.drop_table("event_templates")
