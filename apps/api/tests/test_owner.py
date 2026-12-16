"""The platform owner's routes: only the pinned Clerk user ID gets in, everyone else gets
404, and every read is on the audit trail."""

from __future__ import annotations

import pytest_asyncio
from sqlalchemy import select

from vigilo_api.deps import require_account
from vigilo_api.main import app
from vigilo_core.config import config
from vigilo_identity.repository import get_or_create_account
from vigilo_persistence import session_scope
from vigilo_security.orm import AuditEventRow


@pytest_asyncio.fixture(autouse=True)
async def _cleanup():
    yield
    app.dependency_overrides.pop(require_account, None)
    config.cache_clear()


async def _account(email: str, clerk_user_id: str):
    async with session_scope() as session:
        return await get_or_create_account(session, email=email, clerk_user_id=clerk_user_id)


def _as(a):
    app.dependency_overrides[require_account] = lambda: a


def _pin(monkeypatch, value: str):
    monkeypatch.setenv("VIGILO_OWNER_CLERK_USER_IDS", value)
    config.cache_clear()


ROUTES = ["/v1/owner/me", "/v1/owner/overview", "/v1/owner/orgs"]


async def test_everyone_gets_404_when_no_owner_is_pinned(client, monkeypatch):
    _pin(monkeypatch, "")
    _as(await _account("own-a@a.example", "user_owner"))
    for path in ROUTES:
        assert (await client.get(path)).status_code == 404, path


async def test_only_the_pinned_user_id_gets_in(client, monkeypatch):
    _pin(monkeypatch, "user_owner")
    # Same-looking email on another account: the pin is the user ID, not the address.
    _as(await _account("own-b@a.example", "user_other"))
    for path in ROUTES:
        assert (await client.get(path)).status_code == 404, path

    _as(await _account("own-c@a.example", "user_owner"))
    assert (await client.get("/v1/owner/me")).json() == {"owner": True, "email": "own-c@a.example"}


async def test_the_owner_sees_every_organisation_and_each_read_is_audited(client, monkeypatch):
    _pin(monkeypatch, "user_owner")
    customer = await _account("own-cust@a.example", "user_customer")
    _as(customer)
    org_id = (await client.post("/v1/orgs", json={"name": "Customer", "slug": "owncust"})).json()[
        "org_id"
    ]

    _as(await _account("own-d@a.example", "user_owner"))
    overview = (await client.get("/v1/owner/overview")).json()
    assert overview["organizations"] >= 1 and overview["accounts"] >= 2

    listing = (await client.get("/v1/owner/orgs", params={"q": "owncust"})).json()
    assert [o["slug"] for o in listing["items"]] == ["owncust"]
    assert listing["items"][0]["owner_email"] == "own-cust@a.example"

    detail = (await client.get(f"/v1/owner/orgs/{org_id}")).json()
    assert [m["email"] for m in detail["members"]] == ["own-cust@a.example"]

    async with session_scope() as session:
        events = (
            await session.scalars(
                select(AuditEventRow).where(AuditEventRow.action == "owner.viewed")
            )
        ).all()
    subjects = {e.subject for e in events}
    assert {"overview", "organizations", "organization owncust"} <= subjects
    # The read of one organisation is in that organisation's own trail.
    assert any(str(e.org_id) == org_id for e in events)
