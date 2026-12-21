"use client";

import { useCallback, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { api, ApiError } from "../../lib/api";
import type { ApiKeyResponse } from "../../lib/types";
import { Button } from "../ui";
import { FIELD } from "../ui/field";

const JWT_TEMPLATE = process.env.NEXT_PUBLIC_CLERK_JWT_TEMPLATE ?? "vigilo-api";

const ALL_SCOPES = [
  "vigilo:scan:run",
  "vigilo:scan:read",
  "vigilo:project:read",
  "vigilo:report:read",
  "vigilo:monitor:read",
  "vigilo:monitor:write",
];

export function ApiKeysManager({
  initialKeys,
  orgId,
}: {
  initialKeys: ApiKeyResponse[];
  orgId: string;
}) {
  const { getToken } = useAuth();
  const [keys, setKeys] = useState<ApiKeyResponse[]>(initialKeys);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const token = await getToken({ template: JWT_TEMPLATE });
    if (!token) return;
    setKeys(await api.listApiKeys(token, orgId));
  }, [getToken, orgId]);

  function toggleScope(scope: string) {
    setScopes((current) =>
      current.includes(scope) ? current.filter((s) => s !== scope) : [...current, scope],
    );
  }

  async function handleCreate() {
    setError(null);
    setBusy(true);
    try {
      const token = await getToken({ template: JWT_TEMPLATE });
      if (!token) throw new ApiError(401, null);
      const result = await api.createApiKey(name, scopes, token, orgId);
      setRevealedKey(result.api_key);
      setCopied(false);
      setName("");
      setScopes([]);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't create API key.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(apiKeyId: string) {
    setError(null);
    try {
      const token = await getToken({ template: JWT_TEMPLATE });
      if (!token) throw new ApiError(401, null);
      await api.revokeApiKey(apiKeyId, token, orgId);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't revoke API key.");
    }
  }

  async function handleCopy() {
    if (!revealedKey) return;
    await navigator.clipboard.writeText(revealedKey);
    setCopied(true);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-nx-lg border border-nx-border bg-nx-bg p-4 text-sm space-y-3">
        <p className="font-semibold">New API key</p>
        <label className="block text-xs text-nx-text-muted">
          Name
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="CI pipeline"
            className={`mt-1 block w-full ${FIELD}`}
          />
        </label>

        <div className="space-y-1">
          <p className="text-xs text-nx-text-muted">Scopes</p>
          <div className="grid grid-cols-2 gap-1 text-xs">
            {ALL_SCOPES.map((scope) => (
              <label key={scope} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={scopes.includes(scope)}
                  onChange={() => toggleScope(scope)}
                />
                {scope}
              </label>
            ))}
          </div>
        </div>

        <Button
          size="sm"
          onClick={handleCreate}
          disabled={busy || name.trim() === "" || scopes.length === 0}
        >
          {busy ? "Creating…" : "Create key"}
        </Button>

        {revealedKey ? (
          <div className="rounded-md bg-nx-surface px-3 py-2 space-y-2">
            <p className="text-xs text-severity-critical">
              Copy this key now — it won&apos;t be shown again.
            </p>
            <p className="break-all font-mono text-sm">{revealedKey}</p>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleCopy}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        ) : null}

        {error ? <p className="text-xs text-severity-critical">{error}</p> : null}
      </div>

      {keys.length === 0 ? (
        <p className="text-sm text-nx-text-muted">No API keys yet.</p>
      ) : (
        <ul className="space-y-2">
          {keys.map((key) => {
            const isRevoked = Boolean(key.revoked_at);
            return (
              <li
                key={key.api_key_id}
                className="rounded-nx-lg border border-nx-border bg-nx-bg p-4 text-sm space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className={isRevoked ? "text-nx-text-muted" : "font-medium"}>
                    {key.name}
                  </span>
                  {isRevoked ? (
                    <span className="text-xs text-nx-text-muted">Revoked</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRevoke(key.api_key_id)}
                      className="text-xs underline underline-offset-2"
                    >
                      Revoke
                    </button>
                  )}
                </div>
                <p className="text-xs font-mono text-nx-text-muted">{key.prefix}…</p>
                <p className="text-xs text-nx-text-muted">{key.scopes.join(", ")}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
