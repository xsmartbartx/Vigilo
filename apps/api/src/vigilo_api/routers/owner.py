"""The platform owner's view across every organisation (`/v1/owner`).

Only accounts whose Clerk user ID is on VIGILO_OWNER_CLERK_USER_IDS get in. The pin is the
signed `sub` claim of the Clerk session token, not an email: an address can move between
accounts, a user ID can't. Everyone else, and everyone when the pin is empty, gets a plain
404, so the routes' existence is not disclosed. Every read is written to the audit trail
(`owner.viewed`), so the owner's access is on record like anyone else's.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select

from vigilo_api.audit_log import record
from vigilo_api.deps import AccountDep, SessionDep
from vigilo_core.config import config
from vigilo_identity.models import Account
from vigilo_identity.orm import AccountRow, MembershipRow, OrganizationRow
from vigilo_orchestrator.orm import ScanRow
from vigilo_project.orm import ProjectRow, TargetRow

router = APIRouter(prefix="/v1/owner", tags=["owner"])


def is_platform_owner(account: Account) -> bool:
    pin = config().owner_clerk_user_ids
    return bool(pin) and account.clerk_user_id is not None and account.clerk_user_id in pin


async def require_platform_owner(account: AccountDep) -> Account:
    if not is_platform_owner(account):
        raise HTTPException(status_code=404, detail="Not Found")
    return account


OwnerDep = Annotated[Account, Depends(require_platform_owner)]


@router.get("/me")
async def owner_me(owner: OwnerDep) -> dict:
    """200 for the owner, 404 for everyone else: lets the web app decide whether to show the
    owner link without exposing anything."""
    return {"owner": True, "email": owner.email}


@router.get("/overview")
async def owner_overview(owner: OwnerDep, session: SessionDep) -> dict:
    since = datetime.now(UTC) - timedelta(days=30)
    accounts = await session.scalar(select(func.count()).select_from(AccountRow))
    orgs = await session.scalar(select(func.count()).select_from(OrganizationRow))
    targets = await session.scalar(select(func.count()).select_from(TargetRow))
    scans_30d = await session.scalar(
        select(func.count()).select_from(ScanRow).where(ScanRow.created_at >= since)
    )
    await record(session, owner, None, "owner.viewed", "overview")
    return {
        "accounts": accounts or 0,
        "organizations": orgs or 0,
        "targets": targets or 0,
        "scans_last_30_days": scans_30d or 0,
    }


@router.get("/orgs")
async def owner_orgs(
    owner: OwnerDep,
    session: SessionDep,
    q: Annotated[str | None, Query(max_length=200)] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> dict:
    members = (
        select(MembershipRow.org_id, func.count().label("n"))
        .group_by(MembershipRow.org_id)
        .subquery()
    )
    target_counts = (
        select(ProjectRow.org_id, func.count(TargetRow.id).label("n"))
        .join(TargetRow, TargetRow.project_id == ProjectRow.id)
        .group_by(ProjectRow.org_id)
        .subquery()
    )
    owner_email = (
        select(MembershipRow.org_id, AccountRow.email)
        .join(AccountRow, AccountRow.id == MembershipRow.account_id)
        .where(MembershipRow.role == "owner")
        .subquery()
    )
    stmt = (
        select(
            OrganizationRow,
            func.coalesce(members.c.n, 0),
            func.coalesce(target_counts.c.n, 0),
            owner_email.c.email,
        )
        .outerjoin(members, members.c.org_id == OrganizationRow.id)
        .outerjoin(target_counts, target_counts.c.org_id == OrganizationRow.id)
        .outerjoin(owner_email, owner_email.c.org_id == OrganizationRow.id)
        .order_by(OrganizationRow.created_at.desc(), OrganizationRow.id)
        .limit(limit)
        .offset(offset)
    )
    if q:
        like = f"%{q.lower()}%"
        stmt = stmt.where(
            func.lower(OrganizationRow.name).like(like)
            | func.lower(OrganizationRow.slug).like(like)
            | func.lower(owner_email.c.email).like(like)
        )
    rows = (await session.execute(stmt)).all()
    await record(session, owner, None, "owner.viewed", "organizations", q=q, offset=offset)
    return {
        "items": [
            {
                "id": str(org.id),
                "name": org.name,
                "slug": org.slug,
                "personal": org.is_personal,
                "owner_email": email,
                "members": n_members,
                "targets": n_targets,
                "created_at": org.created_at.isoformat(),
            }
            for org, n_members, n_targets, email in rows
        ],
        "next_offset": offset + limit if len(rows) == limit else None,
    }


@router.get("/orgs/{org_id}")
async def owner_org(org_id: uuid.UUID, owner: OwnerDep, session: SessionDep) -> dict:
    org = await session.get(OrganizationRow, org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="organization not found")
    members = (
        await session.execute(
            select(AccountRow.email, MembershipRow.role, MembershipRow.created_at)
            .join(AccountRow, AccountRow.id == MembershipRow.account_id)
            .where(MembershipRow.org_id == org_id)
            .order_by(MembershipRow.created_at)
        )
    ).all()
    targets = (
        await session.execute(
            select(TargetRow.origin, TargetRow.verification_status, TargetRow.created_at)
            .join(ProjectRow, ProjectRow.id == TargetRow.project_id)
            .where(ProjectRow.org_id == org_id)
            .order_by(TargetRow.created_at.desc())
            .limit(200)
        )
    ).all()
    # The owner's read of one organisation lands in that organisation's own trail too.
    await record(session, owner, org_id, "owner.viewed", f"organization {org.slug}")
    return {
        "id": str(org.id),
        "name": org.name,
        "slug": org.slug,
        "personal": org.is_personal,
        "created_at": org.created_at.isoformat(),
        "members": [
            {"email": email, "role": role, "since": since.isoformat()}
            for email, role, since in members
        ],
        "targets": [
            {"origin": origin, "verification": status, "created_at": created.isoformat()}
            for origin, status, created in targets
        ],
    }
