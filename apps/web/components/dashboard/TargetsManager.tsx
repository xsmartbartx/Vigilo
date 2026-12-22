"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { api, ApiError } from "../../lib/api";
import type { TargetResponse } from "../../lib/types";
import { TargetRow } from "./TargetRow";
import { Button } from "../ui";
import { FIELD } from "../ui/field";

const JWT_TEMPLATE = process.env.NEXT_PUBLIC_CLERK_JWT_TEMPLATE ?? "vigilo-api";

export function TargetsManager({
  initialTargets,
  orgId,
  canAdd = true,
}: {
  initialTargets: TargetResponse[];
  orgId: string;
  canAdd?: boolean;
}) {
  const { getToken } = useAuth();
  const [targets, setTargets] = useState<TargetResponse[]>(initialTargets);
  const [origin, setOrigin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd() {
    setError(null);
    setBusy(true);
    try {
      const token = await getToken({ template: JWT_TEMPLATE });
      if (!token) throw new ApiError(401, null);
      const target = await api.createTarget(origin, token, orgId);
      setTargets((current) => [...current, target]);
      setOrigin("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't add target.");
    } finally {
      setBusy(false);
    }
  }

  function handleVerified(updated: TargetResponse) {
    setTargets((current) =>
      current.map((target) => (target.target_id === updated.target_id ? updated : target)),
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input
          type="text"
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
          aria-label="Site to add"
          placeholder="https://example.com"
          className={`min-w-0 flex-1 ${FIELD}`}
        />
        <Button
          size="sm"
          onClick={handleAdd}
          disabled={!canAdd || busy || origin.trim() === ""}
        >
          {busy ? "Adding…" : "Add target"}
        </Button>
      </div>

      {error ? <p className="text-xs text-severity-critical">{error}</p> : null}

      {targets.length === 0 ? (
        <p className="text-sm text-nx-text-muted">No targets yet.</p>
      ) : (
        <ul className="space-y-2">
          {targets.map((target) => (
            <TargetRow key={target.target_id} target={target} onVerified={handleVerified} />
          ))}
        </ul>
      )}
    </div>
  );
}
