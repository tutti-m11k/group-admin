"""Add organizations, performers, staffing, contracts and notifications.

Revision ID: 20261001_01
Revises: 20260927_02
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261001_01"
down_revision: Union[str, Sequence[str], None] = "20260927_02"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="trial"),
        sa.Column("contact_email", sa.String(length=255)),
        sa.Column("contact_phone", sa.String(length=60)),
        sa.Column("city", sa.String(length=120)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("slug"),
    )
    op.create_index("ix_organizations_slug", "organizations", ["slug"])

    with op.batch_alter_table("events") as batch_op:
        batch_op.add_column(sa.Column("organization_id", sa.Integer(), nullable=True))
        batch_op.create_index("ix_events_organization_id", ["organization_id"])
        batch_op.create_foreign_key(
            "fk_events_organization",
            "organizations",
            ["organization_id"],
            ["id"],
            ondelete="SET NULL",
        )

    op.create_table(
        "organization_members",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="CASCADE")),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE")),
        sa.Column("role", sa.String(length=40), nullable=False, server_default="member"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("organization_id", "admin_id", name="uq_organization_admin"),
        sa.UniqueConstraint("organization_id", "user_id", name="uq_organization_user"),
    )
    op.create_index("ix_organization_members_organization_id", "organization_members", ["organization_id"])
    op.create_index("ix_organization_members_admin_id", "organization_members", ["admin_id"])
    op.create_index("ix_organization_members_user_id", "organization_members", ["user_id"])

    op.create_table(
        "performer_profiles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("stage_name", sa.String(length=200)),
        sa.Column("first_name", sa.String(length=100)),
        sa.Column("last_name", sa.String(length=100)),
        sa.Column("performer_type", sa.String(length=40), nullable=False, server_default="musician"),
        sa.Column("bio", sa.Text()),
        sa.Column("city", sa.String(length=120)),
        sa.Column("country", sa.String(length=80), nullable=False, server_default="Polska"),
        sa.Column("travel_radius_km", sa.Integer()),
        sa.Column("min_rate", sa.Float()),
        sa.Column("currency", sa.String(length=3), nullable=False, server_default="PLN"),
        sa.Column("phone", sa.String(length=60)),
        sa.Column("photo_url", sa.String(length=500)),
        sa.Column("portfolio_url", sa.String(length=500)),
        sa.Column("visibility", sa.String(length=20), nullable=False, server_default="public"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_performer_profiles_user_id", "performer_profiles", ["user_id"])
    op.create_index("ix_performer_profiles_city", "performer_profiles", ["city"])

    op.create_table(
        "performer_instruments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("profile_id", sa.Integer(), sa.ForeignKey("performer_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("proficiency", sa.String(length=30), nullable=False, server_default="professional"),
        sa.Column("is_primary", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.UniqueConstraint("profile_id", "name", name="uq_performer_instrument"),
    )
    op.create_index("ix_performer_instruments_profile_id", "performer_instruments", ["profile_id"])
    op.create_index("ix_performer_instruments_name", "performer_instruments", ["name"])

    op.create_table(
        "availability_slots",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("profile_id", sa.Integer(), sa.ForeignKey("performer_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="available"),
        sa.Column("note", sa.String(length=300)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_availability_slots_profile_id", "availability_slots", ["profile_id"])
    op.create_index("ix_availability_slots_starts_at", "availability_slots", ["starts_at"])
    op.create_index("ix_availability_slots_ends_at", "availability_slots", ["ends_at"])

    op.create_table(
        "event_positions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(length=150), nullable=False),
        sa.Column("instrument", sa.String(length=100)),
        sa.Column("quantity", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("fee", sa.Float()),
        sa.Column("currency", sa.String(length=3), nullable=False, server_default="PLN"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="open"),
        sa.Column("notes", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_event_positions_event_id", "event_positions", ["event_id"])
    op.create_index("ix_event_positions_organization_id", "event_positions", ["organization_id"])
    op.create_index("ix_event_positions_instrument", "event_positions", ["instrument"])

    op.create_table(
        "engagements",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_position_id", sa.Integer(), sa.ForeignKey("event_positions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("performer_id", sa.Integer(), sa.ForeignKey("performer_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="sent"),
        sa.Column("fee", sa.Float()),
        sa.Column("currency", sa.String(length=3), nullable=False, server_default="PLN"),
        sa.Column("response_deadline", sa.DateTime(timezone=True)),
        sa.Column("message", sa.Text()),
        sa.Column("responded_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("event_position_id", "performer_id", name="uq_position_performer"),
    )
    op.create_index("ix_engagements_event_position_id", "engagements", ["event_position_id"])
    op.create_index("ix_engagements_performer_id", "engagements", ["performer_id"])
    op.create_index("ix_engagements_status", "engagements", ["status"])

    op.create_table(
        "day_plan_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ends_at", sa.DateTime(timezone=True)),
        sa.Column("location", sa.String(length=300)),
        sa.Column("notes", sa.Text()),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
    )
    op.create_index("ix_day_plan_items_event_id", "day_plan_items", ["event_id"])
    op.create_index("ix_day_plan_items_organization_id", "day_plan_items", ["organization_id"])

    op.create_table(
        "contracts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("engagement_id", sa.Integer(), sa.ForeignKey("engagements.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="draft"),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("terms_hash", sa.String(length=64), nullable=False),
        sa.Column("generated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True)),
        sa.Column("accepted_at", sa.DateTime(timezone=True)),
        sa.Column("accepted_by_name", sa.String(length=200)),
        sa.Column("accepted_by_ip", sa.String(length=100)),
    )
    op.create_index("ix_contracts_engagement_id", "contracts", ["engagement_id"])

    op.create_table(
        "device_tokens",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token", sa.String(length=500), nullable=False, unique=True),
        sa.Column("platform", sa.String(length=20), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_device_tokens_user_id", "device_tokens", ["user_id"])

    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(length=50), nullable=False, server_default="general"),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("link", sa.String(length=500)),
        sa.Column("read_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"])

    op.create_table(
        "notification_deliveries",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("notification_id", sa.Integer(), sa.ForeignKey("notifications.id", ondelete="CASCADE"), nullable=False),
        sa.Column("channel", sa.String(length=20), nullable=False, server_default="push"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="queued"),
        sa.Column("error", sa.Text()),
        sa.Column("sent_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_notification_deliveries_notification_id", "notification_deliveries", ["notification_id"])
    op.create_index("ix_notification_deliveries_status", "notification_deliveries", ["status"])

    op.create_table(
        "workforce_audit_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="SET NULL")),
        sa.Column("admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL")),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("action", sa.String(length=100), nullable=False),
        sa.Column("entity_type", sa.String(length=80), nullable=False),
        sa.Column("entity_id", sa.String(length=80)),
        sa.Column("payload_json", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_workforce_audit_logs_organization_id", "workforce_audit_logs", ["organization_id"])
    op.create_index("ix_workforce_audit_logs_action", "workforce_audit_logs", ["action"])
    op.create_index("ix_workforce_audit_logs_created_at", "workforce_audit_logs", ["created_at"])


def downgrade() -> None:
    op.drop_table("workforce_audit_logs")
    op.drop_table("notification_deliveries")
    op.drop_table("notifications")
    op.drop_table("device_tokens")
    op.drop_table("contracts")
    op.drop_table("day_plan_items")
    op.drop_table("engagements")
    op.drop_table("event_positions")
    op.drop_table("availability_slots")
    op.drop_table("performer_instruments")
    op.drop_table("performer_profiles")
    op.drop_table("organization_members")
    with op.batch_alter_table("events") as batch_op:
        batch_op.drop_index("ix_events_organization_id")
        batch_op.drop_constraint("fk_events_organization", type_="foreignkey")
        batch_op.drop_column("organization_id")
    op.drop_table("organizations")
