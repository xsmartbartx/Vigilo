"""Vigilo has no billing of its own: `GET /v1/plans` lists the plans and
`GET /v1/billing/plan` shows the active organisation's plan as NEXORA Core set it."""

from __future__ import annotations

import time

from sqlalchemy import update

from vigilo_api.deps import require_account
from vigilo_api.main import app
from vigilo_identity.orm import OrganizationRow
from vigilo_identity.repository import get_or_create_account, set_org_plan_from_core
from vigilo_persistence import session_scope


async def test_list_plans_is_public(client):
    app.dependency_overrides.pop(require_account, None)
    response = await client.get("/v1/plans")
    assert response.status_code == 200


async def test_list_plans_lists_free_and_pro_with_prices(client):
    response = await client.get("/v1/plans")
    body = {plan["plan_id"]: plan for plan in response.json()}
    assert set(body) == {"free", "pro"}
    assert (body["free"]["price_cents"], body["pro"]["price_cents"]) == (0, 2900)
    assert body["pro"]["currency"] == "usd"


async def test_list_plans_reflects_the_free_plans_actual_limits(client):
    response = await client.get("/v1/plans")
    free = next(plan for plan in response.json() if plan["plan_id"] == "free")
    assert free["targets_limit"] == 1
    assert free["scans_per_month_limit"] == 3
    assert free["active_tier_allowed"] is False


async def test_the_stripe_routes_are_gone(client):
    for path in ("/v1/billing/checkout", "/v1/billing/portal", "/v1/billing/webhook"):
        assert (await client.post(path, json={})).status_code in (404, 405), path


async def _linked_team(client, email: str, slug: str, clerk_org_id: str | None) -> str:
    async with session_scope() as session:
        owner = await get_or_create_account(session, email=email, clerk_user_id=f"u_{slug}")
    app.dependency_overrides[require_account] = lambda: owner
    org_id = (await client.post("/v1/orgs", json={"name": slug, "slug": slug})).json()["org_id"]
    if clerk_org_id:
        async with session_scope() as session:
            await session.execute(
                update(OrganizationRow)
                .where(OrganizationRow.slug == slug)
                .values(clerk_org_id=clerk_org_id)
            )
    return org_id


async def test_an_unlinked_organisation_is_free_and_told_where_plans_are_bought(client):
    org_id = await _linked_team(client, "plan-free@b.example", "planfree", None)
    body = (await client.get("/v1/billing/plan", headers={"X-Org-Id": org_id})).json()
    assert body["plan_id"] == "free"
    assert body["linked_to_nexora"] is False
    assert body["complimentary"] is False and body["current_period_end"] is None
    assert body["manage_url"].endswith("/billing")
    app.dependency_overrides.pop(require_account, None)


async def test_a_plan_from_core_shows_with_its_renewal_and_complimentary_flag(client):
    org_id = await _linked_team(client, "plan-pro@b.example", "planpro", "org_2planproabcdefg")
    async with session_scope() as session:
        applied, _ = await set_org_plan_from_core(
            session,
            "org_2planproabcdefg",
            "pro",
            as_of=int(time.time()),
            complimentary=True,
        )
    assert applied
    body = (await client.get("/v1/billing/plan", headers={"X-Org-Id": org_id})).json()
    assert (body["plan_id"], body["linked_to_nexora"], body["complimentary"]) == (
        "pro",
        True,
        True,
    )
    app.dependency_overrides.pop(require_account, None)
