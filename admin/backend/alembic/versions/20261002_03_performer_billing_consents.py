"""Add encrypted performer billing details and consent records."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261002_03"
down_revision: Union[str, Sequence[str], None] = "20261002_02"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "performer_billing_profiles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("settlement_type", sa.String(length=30), nullable=False, server_default="individual"),
        sa.Column("legal_name_encrypted", sa.Text(), nullable=False),
        sa.Column("tax_id_encrypted", sa.Text(), nullable=True),
        sa.Column("billing_address_encrypted", sa.Text(), nullable=False),
        sa.Column("iban_encrypted", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", name="uq_performer_billing_user"),
    )
    op.create_index("ix_performer_billing_profiles_user_id", "performer_billing_profiles", ["user_id"], unique=True)
    op.create_table(
        "performer_consents",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("terms_version", sa.String(length=40), nullable=True),
        sa.Column("terms_accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("privacy_version", sa.String(length=40), nullable=True),
        sa.Column("privacy_accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("marketing_consent", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("marketing_updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", name="uq_performer_consent_user"),
    )
    op.create_index("ix_performer_consents_user_id", "performer_consents", ["user_id"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_performer_consents_user_id", table_name="performer_consents")
    op.drop_table("performer_consents")
    op.drop_index("ix_performer_billing_profiles_user_id", table_name="performer_billing_profiles")
    op.drop_table("performer_billing_profiles")
