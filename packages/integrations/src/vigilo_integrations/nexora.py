"""NEXORA Core: the hourly pull of every organisation's Vigilo plan.

Core owns billing for every NEXORA product and pushes plan changes to
`POST /v1/internal/org-plan`; this pull heals a push missed while Vigilo was down.
`GET /v1/internal/entitlements/vigilo` is signed like the push, over
`"<unix-seconds>.GET <path>"` with the shared `NEXORA_SYNC_SECRET`.
"""

from __future__ import annotations

import hashlib
import hmac
import time
from typing import Any

import httpx

PULL_PATH = "/v1/internal/entitlements/vigilo"
_TIMEOUT_SECONDS = 10.0


class CorePullError(Exception):
    """Core could not be read; nothing was applied."""


def sign_pull(secret: str, timestamp: int, path: str = PULL_PATH) -> str:
    return hmac.new(secret.encode(), f"{timestamp}.GET {path}".encode(), hashlib.sha256).hexdigest()


async def fetch_core_plans(
    secret: str,
    api_url: str,
    *,
    now: int | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> list[dict[str, Any]]:
    """Every organisation Core knows a Vigilo plan for, as Core's entitlement objects
    (`org_id`, `plan_id`, `complimentary`, `current_period_end`, ...)."""
    ts = int(time.time()) if now is None else now
    headers = {"X-Nexora-Timestamp": str(ts), "X-Nexora-Signature": sign_pull(secret, ts)}
    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT_SECONDS, transport=transport) as client:
            resp = await client.get(f"{api_url.rstrip('/')}{PULL_PATH}", headers=headers)
    except httpx.HTTPError as exc:
        raise CorePullError("NEXORA Core could not be reached") from exc
    if resp.status_code != 200:
        raise CorePullError(f"NEXORA Core answered HTTP {resp.status_code}")
    try:
        entitlements = resp.json()["entitlements"]
    except (ValueError, KeyError, TypeError) as exc:
        raise CorePullError("NEXORA Core sent an unexpected body") from exc
    if not isinstance(entitlements, list):
        raise CorePullError("NEXORA Core sent an unexpected body")
    return [e for e in entitlements if isinstance(e, dict)]
