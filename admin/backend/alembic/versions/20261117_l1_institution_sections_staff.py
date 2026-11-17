"""Instytucja: kod instytucji, sekcje, kartoteka pracowników i role orkiestry (K1)."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261117_l1"
down_revision: Union[str, Sequence[str], None] = "20261014_merge01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("organizations") as batch:
        batch.add_column(sa.Column("institution_code", sa.String(length=40), nullable=True))
        batch.create_unique_constraint("uq_organizations_institution_code", ["institution_code"])

    op.create_table(
        "institution_sections",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False, server_default="orchestra"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("organization_id", "name", name="uq_institution_section_name"),
    )
    op.create_index("ix_institution_sections_organization_id", "institution_sections", ["organization_id"])

    op.create_table(
        "institution_staff",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("first_name", sa.String(length=100), nullable=False),
        sa.Column("last_name", sa.String(length=100), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("phone", sa.String(length=60), nullable=True),
        sa.Column("job_type", sa.String(length=20), nullable=False, server_default="musician"),
        sa.Column("section_id", sa.Integer(), sa.ForeignKey("institution_sections.id", ondelete="SET NULL"), nullable=True),
        sa.Column("position_in_section", sa.String(length=30), nullable=True),
        sa.Column("main_instrument", sa.String(length=100), nullable=True),
        sa.Column("extra_instruments_json", sa.Text(), nullable=True),
        sa.Column("employment_type", sa.String(length=20), nullable=False, server_default="employment"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
        sa.Column("photo_url", sa.String(length=500), nullable=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("admin_id", sa.Integer(), sa.ForeignKey("admins.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("organization_id", "email", name="uq_institution_staff_email"),
        sa.UniqueConstraint("organization_id", "user_id", name="uq_institution_staff_user"),
        sa.UniqueConstraint("organization_id", "admin_id", name="uq_institution_staff_admin"),
    )
    op.create_index("ix_institution_staff_organization_id", "institution_staff", ["organization_id"])
    op.create_index("ix_institution_staff_section_id", "institution_staff", ["section_id"])
    op.create_index("ix_institution_staff_status", "institution_staff", ["status"])
    op.create_index("ix_institution_staff_user_id", "institution_staff", ["user_id"])
    op.create_index("ix_institution_staff_admin_id", "institution_staff", ["admin_id"])

    op.create_table(
        "institution_staff_roles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("staff_id", sa.Integer(), sa.ForeignKey("institution_staff.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(length=30), nullable=False),
        sa.UniqueConstraint("staff_id", "role", name="uq_institution_staff_role"),
    )
    op.create_index("ix_institution_staff_roles_staff_id", "institution_staff_roles", ["staff_id"])


def downgrade() -> None:
    op.drop_index("ix_institution_staff_roles_staff_id", table_name="institution_staff_roles")
    op.drop_table("institution_staff_roles")
    for name in ("admin_id", "user_id", "status", "section_id", "organization_id"):
        op.drop_index(f"ix_institution_staff_{name}", table_name="institution_staff")
    op.drop_table("institution_staff")
    op.drop_index("ix_institution_sections_organization_id", table_name="institution_sections")
    op.drop_table("institution_sections")
    with op.batch_alter_table("organizations") as batch:
        batch.drop_constraint("uq_organizations_institution_code", type_="unique")
        batch.drop_column("institution_code")
