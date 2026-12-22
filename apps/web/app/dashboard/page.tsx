import Link from "next/link";
import { api } from "../../lib/api";
import { getActiveOrg, listUsage, sessionToken } from "../../lib/nexora/data";
import { Badge, ButtonLink, EmptyState, PageHeader, StatCard } from "../../components/ui";

const SHOWN_TARGETS = 5;

function ofLimit(used: number, limit: number | null): string {
  return limit === null ? used.toLocaleString("en-US") : `${used.toLocaleString("en-US")} / ${limit.toLocaleString("en-US")}`;
}

export default async function DashboardOverviewPage() {
  const token = await sessionToken();
  const org = await getActiveOrg();
  const [targets, usage] = await Promise.all([api.listTargets(token, org.id), listUsage(org.id)]);
  const verified = targets.filter((t) => t.verification_status === "active").length;
  const meters = usage.filter((row) => row.slug === "vigilo");

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description={`What ${org.name} watches with Vigilo.`}
        actions={
          <>
            <ButtonLink href="/dashboard/targets">Manage targets</ButtonLink>
            <ButtonLink href="/#scan" variant="primary">
              New scan
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Plan"
          value={<span className="capitalize">{org.entitlements.plan_id}</span>}
          note={
            <Link href="/dashboard/billing" className="text-nx-link underline underline-offset-2">
              See plans and billing
            </Link>
          }
        />
        <StatCard
          label="Targets"
          value={ofLimit(targets.length, org.entitlements.targets_limit)}
          note={targets.length === 0 ? "None added yet" : `${verified} verified`}
        />
        {meters.map((row) => (
          <StatCard key={row.meter} label={row.meter} value={ofLimit(row.used, row.limit)} note={`Resets ${row.resetsOn}`} />
        ))}
      </div>

      <section aria-labelledby="targets-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h2 id="targets-heading" className="text-base font-semibold text-nx-text">
            Targets
          </h2>
          {targets.length > SHOWN_TARGETS ? (
            <Link href="/dashboard/targets" className="text-sm text-nx-link underline underline-offset-2">
              All {targets.length} targets
            </Link>
          ) : null}
        </div>
        {targets.length === 0 ? (
          <EmptyState
            title="No targets yet"
            body="Add a site you own to verify it, scan it more deeply and watch its score over time."
            action={
              <ButtonLink href="/dashboard/targets" variant="primary">
                Add a target
              </ButtonLink>
            }
          />
        ) : (
          <ul className="divide-y divide-nx-border rounded-nx-lg border border-nx-border bg-nx-bg text-sm shadow-nx-card">
            {targets.slice(0, SHOWN_TARGETS).map((target) => (
              <li key={target.target_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                <span className="min-w-0 break-all font-medium text-nx-text">{target.origin}</span>
                <span className="flex items-center gap-4">
                  {target.verification_status === "active" ? (
                    <Badge tone="success">Verified</Badge>
                  ) : (
                    <Badge>Unverified</Badge>
                  )}
                  <Link
                    href={`/targets/${target.target_id}/monitoring`}
                    aria-label={`Monitoring for ${target.origin}`}
                    className="text-nx-link underline underline-offset-2"
                  >
                    Monitoring
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
