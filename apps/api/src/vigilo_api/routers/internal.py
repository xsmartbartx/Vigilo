"""`POST /v1/internal/org-plan`: NEXORA Core tells Vigilo the plan an organisation has.
Core owns billing for every NEXORA product (Stripe checkout, portal and webhook live
there; see NEXORA's ADR-0021); Vigilo has none of its own.

Not a user-facing route: it is authenticated by an HMAC signature, not a session, and it
answers 404 until `NEXORA_SYNC_SECRET` is configured. Idempotent, so Core can resend
safely. An update with an older `as_of` than one already applied is acknowledged and
ignored (`stale`). A plan for a Clerk organisation not linked to Vigilo yet is
remembered and applied when it is (`ignored` for now), so Core never fails on it. The
hourly pull (`vigilo_scanner.jobs.sync_core_plans_job`) heals a missed push.
"""

from __future__ import annotations

import json
import re
from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, Request

from vigilo_api.core_sync import verify
from vigilo_api.deps import SessionDep
from vigilo_core.config import config
from vigilo_identity.repository import set_org_plan_from_core
from vigilo_security.audit import AuditEvent, audit

router = APIRouter(prefix="/v1/internal", tags=["internal"])

_ORG_ID = re.compile(r"^org_[A-Za-z0-9]{10,64}$")
_PLANS = {"free", "pro"}
_MAX_BODY = 1024


def _optional_seconds(value: object) -> bool:
    return value is None or (
        isinstance(value, int) and not isinstance(value, bool) and 0 <= value < 10**11
    )


@router.post("/org-plan")
async def apply_org_plan(request: Request, session: SessionDep) -> dict[str, str]:
    secret = config().nexora_sync_secret
    if not secret:
        raise HTTPException(status_code=404, detail="not found")

    body = await request.body()
    if len(body) > _MAX_BODY or not verify(
        secret,
        request.headers.get("X-Nexora-Timestamp"),
        request.headers.get("X-Nexora-Signature"),
        body,
    ):
        raise HTTPException(status_code=401, detail="invalid signature")

    try:
        payload = json.loads(body)
        org_id, plan_id = payload["clerk_org_id"], payload["plan_id"]
        as_of = payload.get("as_of")
        period_end = payload.get("current_period_end")
        complimentary = payload.get("complimentary", False)
    except (ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(status_code=400, detail="invalid payload") from None
    if (
        not isinstance(org_id, str)
        or not _ORG_ID.match(org_id)
        or plan_id not in _PLANS
        or not _optional_seconds(as_of)
        or not _optional_seconds(period_end)
        or not isinstance(complimentary, bool)
    ):
        raise HTTPException(status_code=400, detail="invalid payload")

    applied, org = await set_org_plan_from_core(
        session,
        org_id,
        plan_id,
        as_of=as_of,
        complimentary=complimentary,
        current_period_end=(
            datetime.fromtimestamp(period_end, UTC) if period_end is not None else None
        ),
    )
    if not applied:
        return {"status": "stale"}
    if org is None:
        return {"status": "ignored"}

    await audit(
        session,
        AuditEvent(
            actor="nexora-core",
            action="org_plan_synced",
            subject=org_id,
            account_id=org.created_by,
            org_id=org.id,
            metadata={"plan_id": plan_id},
        ),
    )
    return {"status": "applied"}
