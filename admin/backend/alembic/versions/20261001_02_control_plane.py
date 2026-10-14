"""Add the Group Admin control-plane tables and billing metadata.

Revision ID: 20261001_02
Revises: 20261001_01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261001_02"
down_revision: Union[str, Sequence[str], None] = "20261001_01"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("admins") as batch_op:
        batch_op.add_column(sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()))
        batch_op.add_column(sa.Column("created_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True))

    op.execute(sa.text("UPDATE admins SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL"))

    with op.batch_alter_table("organizations") as batch_op:
        batch_op.add_column(sa.Column("domain", sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column("infra_name", sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column("contact_name", sa.String(length=200), nullable=True))
        batch_op.add_column(sa.Column("notes", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("monthly_fee_pln", sa.Float(), nullable=True))
        batch_op.add_column(sa.Column("service_margin_pct", sa.Float(), nullable=True))
        batch_op.add_column(sa.Column("rate_notes", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.create_unique_constraint("uq_organizations_domain", ["domain"])
        batch_op.create_unique_constraint("uq_organizations_infra_name", ["infra_name"])

    op.execute(sa.text("UPDATE organizations SET updated_at = created_at WHERE updated_at IS NULL"))

    op.create_table(
        "organization_contracts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("file_key", sa.String(length=500), nullable=False),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("uploaded_by_admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL")),
        sa.Column("uploaded_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_organization_contracts_organization_id", "organization_contracts", ["organization_id"])

    op.create_table(
        "organization_payment_schedule",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("due_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("amount", sa.Float(), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False, server_default="PLN"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="PENDING"),
        sa.Column("note", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_organization_payment_schedule_organization_id", "organization_payment_schedule", ["organization_id"])

    op.create_table(
        "platform_announcements",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("target_tenant_type", sa.String(length=20), nullable=False, server_default="ALL"),
        sa.Column("target_tenant_ids_json", sa.Text()),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("banner_level", sa.String(length=20), nullable=False, server_default="INFO"),
        sa.Column("created_by_admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "support_tickets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("subject", sa.String(length=250), nullable=False),
        sa.Column("category", sa.String(length=30), nullable=False, server_default="OTHER"),
        sa.Column("priority", sa.String(length=20), nullable=False, server_default="MEDIUM"),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="OPEN"),
        sa.Column("assigned_to_admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_support_tickets_organization_id", "support_tickets", ["organization_id"])
    op.create_index("ix_support_tickets_status", "support_tickets", ["status"])

    op.create_table(
        "support_messages",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("ticket_id", sa.Integer(), sa.ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender_type", sa.String(length=20), nullable=False),
        sa.Column("sender_admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL")),
        sa.Column("sender_user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("sender_name", sa.String(length=200)),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("attachments_json", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_support_messages_ticket_id", "support_messages", ["ticket_id"])


def downgrade() -> None:
    op.drop_table("support_messages")
    op.drop_table("support_tickets")
    op.drop_table("platform_announcements")
    op.drop_table("organization_payment_schedule")
    op.drop_table("organization_contracts")

    with op.batch_alter_table("organizations") as batch_op:
        batch_op.drop_constraint("uq_organizations_infra_name", type_="unique")
        batch_op.drop_constraint("uq_organizations_domain", type_="unique")
        for column in ("updated_at", "rate_notes", "service_margin_pct", "monthly_fee_pln", "notes", "contact_name", "infra_name", "domain"):
            batch_op.drop_column(column)

    with op.batch_alter_table("admins") as batch_op:
        batch_op.drop_column("last_login_at")
        batch_op.drop_column("created_at")
        batch_op.drop_column("is_active")
