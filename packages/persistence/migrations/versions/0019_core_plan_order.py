"""Order NEXORA Core's plan updates and keep what Core says about them: `as_of` (Core's
time, Unix seconds) lets Vigilo ignore an update older than one already applied, now
that Core both pushes and is pulled; `complimentary` and `current_period_end` are shown
on the Billing page.

Revision ID: 0019
Revises: 0018
Create Date: 2026-12-16 12:00:00.000000
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0019"
down_revision: str | None = "0018"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "core_org_plans", sa.Column("as_of", sa.BigInteger(), server_default="0", nullable=False)
    )
    op.add_column(
        "core_org_plans",
        sa.Column("complimentary", sa.Boolean(), server_default=sa.false(), nullable=False),
    )
    op.add_column(
        "core_org_plans",
        sa.Column("current_period_end", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("core_org_plans", "current_period_end")
    op.drop_column("core_org_plans", "complimentary")
    op.drop_column("core_org_plans", "as_of")
