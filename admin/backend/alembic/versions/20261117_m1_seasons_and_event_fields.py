"""Sezony instytucji, nowe pola wydarzeń (typ, miejsce, koniec, strój) i zmiany po publikacji."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261117_m1"
down_revision: Union[str, Sequence[str], None] = "20261117_l1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

EVENT_COLUMNS = (
    "season_id",
    "event_type",
    "series",
    "status",
    "external_source",
    "external_id",
    "parent_event_id",
    "place_kind",
    "venue_name",
    "address",
    "postal_code",
    "city",
    "end_time",
    "dress_code",
    "revision",
    "updated_at",
)


def upgrade() -> None:
    op.create_table(
        "seasons",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("starts_on", sa.Date(), nullable=False),
        sa.Column("ends_on", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="draft"),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "published_by_staff_id",
            sa.Integer(),
            sa.ForeignKey("institution_staff.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("import_settings_json", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_seasons_id", "seasons", ["id"])
    op.create_index("ix_seasons_organization_id", "seasons", ["organization_id"])

    with op.batch_alter_table("events") as batch:
        batch.add_column(sa.Column("season_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("event_type", sa.String(length=30), nullable=True))
        batch.add_column(sa.Column("series", sa.String(length=120), nullable=True))
        batch.add_column(sa.Column("status", sa.String(length=20), nullable=False, server_default="scheduled"))
        batch.add_column(sa.Column("external_source", sa.String(length=60), nullable=True))
        batch.add_column(sa.Column("external_id", sa.String(length=120), nullable=True))
        batch.add_column(sa.Column("parent_event_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("place_kind", sa.String(length=20), nullable=True))
        batch.add_column(sa.Column("venue_name", sa.String(length=200), nullable=True))
        batch.add_column(sa.Column("address", sa.String(length=255), nullable=True))
        batch.add_column(sa.Column("postal_code", sa.String(length=20), nullable=True))
        batch.add_column(sa.Column("city", sa.String(length=120), nullable=True))
        batch.add_column(sa.Column("end_time", sa.Time(), nullable=True))
        batch.add_column(sa.Column("dress_code", sa.String(length=200), nullable=True))
        batch.add_column(sa.Column("revision", sa.Integer(), nullable=False, server_default="0"))
        batch.add_column(sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True))
        batch.create_foreign_key("fk_events_season_id", "seasons", ["season_id"], ["id"], ondelete="SET NULL")
        batch.create_foreign_key("fk_events_parent_event_id", "events", ["parent_event_id"], ["id"], ondelete="SET NULL")
        batch.create_unique_constraint("uq_events_external", ["organization_id", "external_source", "external_id"])
        batch.create_index("ix_events_season_id", ["season_id"])
        batch.create_index("ix_events_parent_event_id", ["parent_event_id"])

    op.execute("UPDATE events SET event_type = role WHERE role IN ('concert', 'education')")

    op.create_table(
        "event_changes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("changed_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column(
            "changed_by_staff_id",
            sa.Integer(),
            sa.ForeignKey("institution_staff.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("fields_json", sa.Text(), nullable=False),
    )
    op.create_index("ix_event_changes_event_id", "event_changes", ["event_id"])


def downgrade() -> None:
    op.drop_index("ix_event_changes_event_id", table_name="event_changes")
    op.drop_table("event_changes")
    with op.batch_alter_table("events") as batch:
        batch.drop_index("ix_events_parent_event_id")
        batch.drop_index("ix_events_season_id")
        batch.drop_constraint("uq_events_external", type_="unique")
        batch.drop_constraint("fk_events_parent_event_id", type_="foreignkey")
        batch.drop_constraint("fk_events_season_id", type_="foreignkey")
        for name in reversed(EVENT_COLUMNS):
            batch.drop_column(name)
    op.drop_index("ix_seasons_organization_id", table_name="seasons")
    op.drop_index("ix_seasons_id", table_name="seasons")
    op.drop_table("seasons")
