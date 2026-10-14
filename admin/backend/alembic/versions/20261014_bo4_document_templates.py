"""Document templates, issued documents and the draft B2B service agreement template."""

import json
import uuid
from datetime import datetime, timezone
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from services.document_templates.default_templates import (
    DEFAULT_B2B_TEMPLATE_BODY,
    DEFAULT_B2B_TEMPLATE_NAME,
    DEFAULT_B2B_TEMPLATE_SCHEMA,
)


revision: str = "20261014_bo4"
down_revision: Union[str, Sequence[str], None] = "20261014_bo3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    templates = op.create_table(
        "document_templates",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("family_id", sa.String(length=36), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("is_current", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("scope", sa.String(length=20), nullable=False, server_default="platform"),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE")),
        sa.Column("kind", sa.String(length=40), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("body_markdown", sa.Text(), nullable=False),
        sa.Column("variables_schema", sa.Text()),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_by_admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL")),
        sa.Column("created_by_user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("family_id", "version", name="uq_document_templates_family_version"),
    )
    op.create_index("ix_document_templates_family_id", "document_templates", ["family_id"])
    op.create_index("ix_document_templates_organization_id", "document_templates", ["organization_id"])

    op.create_table(
        "issued_documents",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("template_id", sa.Integer(), sa.ForeignKey("document_templates.id", ondelete="SET NULL")),
        sa.Column("template_version", sa.Integer()),
        sa.Column("kind", sa.String(length=40), nullable=False),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="SET NULL")),
        sa.Column("recipient_user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("body_html", sa.Text(), nullable=False),
        sa.Column("content_json", sa.Text(), nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("variables_json", sa.Text()),
        sa.Column("contract_terms_json", sa.Text()),
        sa.Column("issuer_name", sa.String(length=255), nullable=False),
        sa.Column("recipient_name", sa.String(length=255), nullable=False),
        sa.Column("recipient_email", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="draft"),
        sa.Column("access_token_hash", sa.String(length=64)),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
        sa.Column("sent_at", sa.DateTime(timezone=True)),
        sa.Column("viewed_at", sa.DateTime(timezone=True)),
        sa.Column("accepted_at", sa.DateTime(timezone=True)),
        sa.Column("accepted_by_name", sa.String(length=200)),
        sa.Column("accepted_by_position", sa.String(length=200)),
        sa.Column("accepted_by_ip", sa.String(length=100)),
        sa.Column("accepted_by_user_agent", sa.Text()),
        sa.Column("acceptance_hash", sa.String(length=64)),
        sa.Column("rejected_at", sa.DateTime(timezone=True)),
        sa.Column("rejection_reason", sa.Text()),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("pdf_key", sa.String(length=512)),
        sa.Column("created_by_admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL")),
        sa.Column("created_by_user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_issued_documents_access_token_hash", "issued_documents", ["access_token_hash"], unique=True)
    op.create_index("ix_issued_documents_template_id", "issued_documents", ["template_id"])
    op.create_index("ix_issued_documents_organization_id", "issued_documents", ["organization_id"])
    op.create_index("ix_issued_documents_recipient_user_id", "issued_documents", ["recipient_user_id"])

    now = datetime.now(timezone.utc)
    op.bulk_insert(
        templates,
        [
            {
                "family_id": str(uuid.uuid4()),
                "version": 1,
                "is_current": True,
                "scope": "platform",
                "kind": "b2b_service",
                "name": DEFAULT_B2B_TEMPLATE_NAME,
                "body_markdown": DEFAULT_B2B_TEMPLATE_BODY,
                "variables_schema": json.dumps(DEFAULT_B2B_TEMPLATE_SCHEMA, ensure_ascii=False),
                "is_active": True,
                "created_at": now,
                "updated_at": now,
            }
        ],
    )


def downgrade() -> None:
    op.drop_table("issued_documents")
    op.drop_table("document_templates")
