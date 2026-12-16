"""`GET /v1/billing/plan` and `GET /v1/plans`.

Vigilo has no billing of its own: plans are bought, changed and cancelled in the NEXORA
Console, and NEXORA Core tells Vigilo the result (`routers/internal.py` for the push,
`vigilo_scanner.jobs.sync_core_plans_job` for the hourly pull). These routes only show
what applies and where to change it.
"""

from __future__ import annotations

from fastapi import APIRouter

from vigilo_api.deps import ActiveOrgDep, SessionDep
from vigilo_api.schemas import OrgPlanResponse, PlanResponse
from vigilo_billing import PLANS
from vigilo_core.config import config
from vigilo_identity.org_repository import get_org, plan_id_for_org
from vigilo_identity.orm import CoreOrgPlanRow

router = APIRouter(prefix="/v1/billing", tags=["billing"])

# A separate router (bare /v1 prefix, not /v1/billing) for GET /v1/plans —
# the dashboard's billing page's plan-comparison data. Genuinely public: no
# account, no session, just the static in-memory PLANS dict.
plans_router = APIRouter(prefix="/v1", tags=["billing"])


@router.get("/plan")
async def org_plan(org: ActiveOrgDep, session: SessionDep) -> OrgPlanResponse:
    """The active organisation's Vigilo plan as NEXORA Core last told it. Only an
    organisation linked to a NEXORA (Clerk) organisation can have a paid plan."""
    organization = await get_org(session, org.org_id)
    clerk_org_id = organization.clerk_org_id if organization else None
    core = await session.get(CoreOrgPlanRow, clerk_org_id) if clerk_org_id else None
    plan_id = await plan_id_for_org(session, org.org_id) or "free"
    paid = plan_id != "free"
    return OrgPlanResponse(
        plan_id=plan_id,
        linked_to_nexora=clerk_org_id is not None,
        complimentary=bool(core and core.complimentary and paid),
        current_period_end=core.current_period_end if core and paid else None,
        manage_url=config().nexora_console_billing_url,
    )


@plans_router.get("/plans")
async def list_plans() -> list[PlanResponse]:
    return [PlanResponse.model_validate(plan) for plan in PLANS.values()]
