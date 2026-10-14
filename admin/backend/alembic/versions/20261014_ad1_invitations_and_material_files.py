"""Organization invitations and private PDF files for production materials."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261014_ad1"
down_revision: Union[str, Sequence[str], None] = "20261002_03"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


MATERIAL_FILE_COLUMNS = (
    ("storage_key", sa.String(length=500)),
    ("original_filename", sa.String(length=255)),
    ("content_type", sa.String(length=100)),
    ("file_size", sa.Integer()),
    ("file_sha256", sa.String(length=64)),
    ("page_count", sa.Integer()),
)


def upgrade() -> None:
    op.create_table(
        "organization_invitations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("role", sa.String(length=40), nullable=False, server_default="member"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column("invited_by_admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL"), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("token_hash", name="uq_organization_invitation_token_hash"),
    )
    op.create_index("ix_organization_invitations_organization_id", "organization_invitations", ["organization_id"])
    op.create_index("ix_organization_invitations_email", "organization_invitations", ["email"])
    op.create_index("ix_organization_invitations_user_id", "organization_invitations", ["user_id"])
    op.create_index("ix_organization_invitations_status", "organization_invitations", ["status"])

    # production_materials / material_annotations powstawały dotąd tylko przez
    # create_all, więc w części baz już istnieją, a w części nie.
    inspector = sa.inspect(op.get_bind())
    if not inspector.has_table("production_materials"):
        op.create_table(
            "production_materials",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
            sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="SET NULL"), nullable=True),
            sa.Column("file_relpath", sa.String(length=500), nullable=False),
            sa.Column("title", sa.String(length=255), nullable=False),
            sa.Column("material_type", sa.String(length=50), nullable=False, server_default="score"),
            sa.Column("target_cast_type", sa.String(length=50), nullable=False, server_default="all"),
            sa.Column("target_section", sa.String(length=100), nullable=True),
            sa.Column("is_public_to_cast", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("uploaded_by_admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL"), nullable=True),
            *[sa.Column(name, column_type, nullable=True) for name, column_type in MATERIAL_FILE_COLUMNS],
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_production_materials_organization_id", "production_materials", ["organization_id"])
        op.create_index("ix_production_materials_event_id", "production_materials", ["event_id"])
        op.create_index("ix_production_materials_target_section", "production_materials", ["target_section"])
    else:
        existing = {column["name"] for column in inspector.get_columns("production_materials")}
        for name, column_type in MATERIAL_FILE_COLUMNS:
            if name not in existing:
                op.add_column("production_materials", sa.Column(name, column_type, nullable=True))

    if not inspector.has_table("material_annotations"):
        op.create_table(
            "material_annotations",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("material_id", sa.Integer(), sa.ForeignKey("production_materials.id", ondelete="CASCADE"), nullable=False),
            sa.Column("author_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("author_role", sa.String(length=50), nullable=False, server_default="section_leader"),
            sa.Column("page_number", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("layer_type", sa.String(length=30), nullable=False, server_default="section_shared"),
            sa.Column("section", sa.String(length=100), nullable=True),
            sa.Column("drawing_data_json", sa.Text(), nullable=False, server_default="[]"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_material_annotations_material_id", "material_annotations", ["material_id"])
        op.create_index("ix_material_annotations_author_id", "material_annotations", ["author_id"])
        op.create_index("ix_material_annotations_section", "material_annotations", ["section"])


def downgrade() -> None:
    # Tabele materiałów zostają (mogły istnieć przed tą migracją); usuwamy tylko kolumny plików.
    with op.batch_alter_table("production_materials") as batch:
        for name, _ in reversed(MATERIAL_FILE_COLUMNS):
            batch.drop_column(name)
    op.drop_index("ix_organization_invitations_status", table_name="organization_invitations")
    op.drop_index("ix_organization_invitations_user_id", table_name="organization_invitations")
    op.drop_index("ix_organization_invitations_email", table_name="organization_invitations")
    op.drop_index("ix_organization_invitations_organization_id", table_name="organization_invitations")
    op.drop_table("organization_invitations")
