"""NEXORA Core -> Vigilo plan sync: signature checks and the endpoint end to end."""

from __future__ import annotations

import json
import time

import pytest
from sqlalchemy import update

from vigilo_api.core_sync import REPLAY_WINDOW_SECONDS, sign, verify
from vigilo_api.deps import require_account
from vigilo_api.main import app
from vigilo_core.config import config
from vigilo_identity.org_repository import plan_id_for_org
from vigilo_identity.orm import OrganizationRow
from vigilo_identity.repository import get_or_create_account
from vigilo_persistence import session_scope

SECRET = "test-shared-secret"
CLERK_ORG = "org_2abcdefghijk"


def _signed(body: dict | bytes, ts: int | None = None, secret: str = SECRET) -> tuple[bytes, dict]:
    raw = body if isinstance(body, bytes) else json.dumps(body).encode()
    ts = int(time.time()) if ts is None else ts
    return raw, {
        "X-Nexora-Timestamp": str(ts),
        "X-Nexora-Signature": sign(secret, ts, raw),
        "Content-Type": "application/json",
    }


class TestSignature:
    def test_accepts_a_fresh_correct_signature(self):
        body = b'{"x":1}'
        assert verify(SECRET, "1000", sign(SECRET, 1000, body), body, now=1000)

    def test_rejects_wrong_secret_tampered_body_and_missing_headers(self):
        body = b'{"x":1}'
        good = sign(SECRET, 1000, body)
        assert not verify("other", "1000", good, body, now=1000)
        assert not verify(SECRET, "1000", good, b'{"x":2}', now=1000)
        assert not verify(SECRET, None, good, body, now=1000)
        assert not verify(SECRET, "1000", None, body, now=1000)
        assert not verify(SECRET, "not-a-number", good, body, now=1000)

    def test_rejects_stale_and_future_timestamps(self):
        body = b"{}"
        sig = sign(SECRET, 1000, body)
        assert verify(SECRET, "1000", sig, body, now=1000 + REPLAY_WINDOW_SECONDS)
        assert not verify(SECRET, "1000", sig, body, now=1000 + REPLAY_WINDOW_SECONDS + 1)
        assert not verify(SECRET, "1000", sig, body, now=1000 - REPLAY_WINDOW_SECONDS - 1)


@pytest.fixture
def secret(monkeypatch):
    monkeypatch.setenv("NEXORA_SYNC_SECRET", SECRET)
    config.cache_clear()
    yield
    config.cache_clear()


@pytest.fixture(autouse=True)
def _no_overrides():
    yield
    app.dependency_overrides.pop(require_account, None)


async def _linked_org(client, clerk_org_id: str = CLERK_ORG) -> str:
    """A team organisation created in Vigilo and linked to a Clerk organisation."""
    async with session_scope() as session:
        owner = await get_or_create_account(session, email="owner@example.com", clerk_user_id="u1")
    app.dependency_overrides[require_account] = lambda: owner
    resp = await client.post("/v1/orgs", json={"name": "Acme", "slug": "acme"})
    assert resp.status_code == 201, resp.text
    org_id = resp.json()["org_id"]
    async with session_scope() as session:
        await session.execute(
            update(OrganizationRow)
            .where(OrganizationRow.slug == "acme")
            .values(clerk_org_id=clerk_org_id)
        )
    return org_id


async def _plan(org_id: str) -> str | None:
    import uuid

    async with session_scope() as session:
        return await plan_id_for_org(session, uuid.UUID(org_id))


async def test_the_endpoint_does_not_exist_until_a_secret_is_configured(client, monkeypatch):
    monkeypatch.delenv("NEXORA_SYNC_SECRET", raising=False)
    config.cache_clear()
    raw, headers = _signed({"clerk_org_id": CLERK_ORG, "plan_id": "pro"})
    assert (
        await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    ).status_code == 404


async def test_an_unsigned_or_badly_signed_call_is_a_401(client, secret):
    unsigned = await client.post(
        "/v1/internal/org-plan", json={}
    )  # what Core's own smoke test sends
    assert unsigned.status_code == 401
    raw, headers = _signed({"clerk_org_id": CLERK_ORG, "plan_id": "pro"}, secret="wrong")
    assert (
        await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    ).status_code == 401
    raw, headers = _signed(
        {"clerk_org_id": CLERK_ORG, "plan_id": "pro"}, ts=int(time.time()) - 3600
    )
    assert (
        await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    ).status_code == 401


@pytest.mark.parametrize(
    "payload",
    [
        {"clerk_org_id": "not-an-org", "plan_id": "pro"},
        {"clerk_org_id": CLERK_ORG, "plan_id": "enterprise"},
        {"clerk_org_id": CLERK_ORG},
        {"plan_id": "pro"},
    ],
)
async def test_a_signed_but_malformed_payload_is_a_400(client, secret, payload):
    raw, headers = _signed(payload)
    assert (
        await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    ).status_code == 400


async def test_a_plan_for_an_unlinked_organisation_is_acknowledged_and_ignored(client, secret):
    raw, headers = _signed({"clerk_org_id": "org_neverseen12345", "plan_id": "pro"})
    resp = await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    assert resp.status_code == 200
    assert resp.json() == {"status": "ignored"}


async def test_pro_then_free_changes_a_linked_organisations_plan(client, secret):
    org_id = await _linked_org(client)
    assert await _plan(org_id) is None  # free to begin with

    raw, headers = _signed({"clerk_org_id": CLERK_ORG, "plan_id": "pro"})
    resp = await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    assert resp.json() == {"status": "applied"}
    assert await _plan(org_id) == "pro"

    raw, headers = _signed({"clerk_org_id": CLERK_ORG, "plan_id": "free"})
    assert (
        await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    ).status_code == 200
    assert await _plan(org_id) is None


async def test_the_same_update_twice_is_harmless(client, secret):
    org_id = await _linked_org(client)
    for _ in range(2):
        raw, headers = _signed({"clerk_org_id": CLERK_ORG, "plan_id": "pro"})
        assert (
            await client.post("/v1/internal/org-plan", content=raw, headers=headers)
        ).status_code == 200
    assert await _plan(org_id) == "pro"


async def test_an_update_older_than_the_last_applied_one_is_ignored(client, secret):
    org_id = await _linked_org(client)
    now = int(time.time())
    raw, headers = _signed({"clerk_org_id": CLERK_ORG, "plan_id": "pro", "as_of": now})
    assert (await client.post("/v1/internal/org-plan", content=raw, headers=headers)).json() == {
        "status": "applied"
    }
    raw, headers = _signed({"clerk_org_id": CLERK_ORG, "plan_id": "free", "as_of": now - 60})
    assert (await client.post("/v1/internal/org-plan", content=raw, headers=headers)).json() == {
        "status": "stale"
    }
    assert await _plan(org_id) == "pro"


async def test_core_extras_are_accepted_and_validated(client, secret):
    await _linked_org(client)
    body = {
        "clerk_org_id": CLERK_ORG,
        "product": "vigilo",
        "plan_id": "pro",
        "as_of": int(time.time()),
        "current_period_end": 1_900_000_000,
        "complimentary": True,
    }
    raw, headers = _signed(body)
    assert (await client.post("/v1/internal/org-plan", content=raw, headers=headers)).json() == {
        "status": "applied"
    }
    for bad in ({"as_of": "soon"}, {"current_period_end": -1}, {"complimentary": "yes"}):
        raw, headers = _signed({**body, **bad})
        assert (
            await client.post("/v1/internal/org-plan", content=raw, headers=headers)
        ).status_code == 400


async def test_the_hourly_pull_applies_cores_list_and_frees_everyone_else(client, monkeypatch):
    import httpx

    from vigilo_integrations.nexora import PULL_PATH, sign_pull
    from vigilo_scanner.jobs import sync_core_plans_job

    org_id = await _linked_org(client)
    other = "org_2otherorgabcdefg"
    async with session_scope() as session:
        from vigilo_identity.repository import set_org_plan_from_core

        await set_org_plan_from_core(session, other, "pro", as_of=1)

    monkeypatch.setenv("NEXORA_SYNC_SECRET", SECRET)
    monkeypatch.setenv("NEXORA_API_URL", "https://core.test")
    config.cache_clear()
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["ts"] = request.headers["X-Nexora-Timestamp"]
        seen["sig"] = request.headers["X-Nexora-Signature"]
        return httpx.Response(
            200,
            json={
                "entitlements": [
                    {
                        "org_id": CLERK_ORG,
                        "product": "vigilo",
                        "plan_id": "pro",
                        "current_period_end": None,
                        "complimentary": True,
                        "limits": {},
                    }
                ]
            },
        )

    await sync_core_plans_job({}, transport=httpx.MockTransport(handler))
    config.cache_clear()
    assert seen["url"] == f"https://core.test{PULL_PATH}"
    assert seen["sig"] == sign_pull(SECRET, int(seen["ts"]))
    assert await _plan(org_id) == "pro"
    async with session_scope() as session:
        from vigilo_identity.orm import CoreOrgPlanRow

        assert (await session.get(CoreOrgPlanRow, other)).plan_id == "free"


async def _pull(monkeypatch, entitlements: list) -> None:
    import httpx

    from vigilo_scanner.jobs import sync_core_plans_job

    monkeypatch.setenv("NEXORA_SYNC_SECRET", SECRET)
    config.cache_clear()
    answer = httpx.Response(200, json={"entitlements": entitlements})
    await sync_core_plans_job({}, transport=httpx.MockTransport(lambda r: answer))


@pytest.mark.parametrize(
    "entitlements", [[None], [{"plan_id": "pro"}], [{"org_id": CLERK_ORG, "plan_id": "galaxy"}]]
)
async def test_an_unreadable_entry_frees_nobody(client, secret, monkeypatch, entitlements):
    org_id = await _linked_org(client)
    body = {"clerk_org_id": CLERK_ORG, "plan_id": "pro", "as_of": int(time.time()) - 60}
    raw, headers = _signed(body)
    await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    await _pull(monkeypatch, entitlements)
    assert await _plan(org_id) == "pro"


async def test_a_late_update_older_than_the_pull_does_not_bring_a_plan_back(
    client, secret, monkeypatch
):
    org_id = await _linked_org(client)
    for plan, age in (("free", 120), ("pro", 60)):
        if plan == "pro":
            await _pull(monkeypatch, [])
        body = {"clerk_org_id": CLERK_ORG, "plan_id": plan, "as_of": int(time.time()) - age}
        raw, headers = _signed(body)
        resp = await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    assert resp.json() == {"status": "stale"}
    assert await _plan(org_id) is None


async def test_core_replaces_a_subscription_vigilo_sold_itself(client, secret):
    import uuid

    from vigilo_identity.repository import upsert_subscription

    org_id = await _linked_org(client)
    async with session_scope() as session:
        owner = await get_or_create_account(session, email="owner@example.com", clerk_user_id="u1")
        await upsert_subscription(
            session, owner.id, "pro", "active", "stripe", "sub_old", None, org_id=uuid.UUID(org_id)
        )
    assert await _plan(org_id) == "pro"
    raw, headers = _signed({"clerk_org_id": CLERK_ORG, "plan_id": "free"})
    await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    assert await _plan(org_id) is None


async def test_a_failed_pull_changes_nothing(client, monkeypatch):
    import httpx

    from vigilo_scanner.jobs import sync_core_plans_job

    org_id = await _linked_org(client)
    raw, headers = _signed({"clerk_org_id": CLERK_ORG, "plan_id": "pro"})
    monkeypatch.setenv("NEXORA_SYNC_SECRET", SECRET)
    config.cache_clear()
    await client.post("/v1/internal/org-plan", content=raw, headers=headers)
    await sync_core_plans_job(
        {}, transport=httpx.MockTransport(lambda r: httpx.Response(503, json={}))
    )
    config.cache_clear()
    assert await _plan(org_id) == "pro"
