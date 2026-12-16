import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { api } from "../../../lib/api";
import { getActiveOrg } from "../../../lib/nexora/data";
import type { PlanResponse } from "../../../lib/types";

const JWT_TEMPLATE = process.env.NEXT_PUBLIC_CLERK_JWT_TEMPLATE ?? "vigilo-api";

const PLAN_ORDER = ["free", "pro"];

function formatLimit(value: number | null): string {
  return value === null ? "Unlimited" : String(value);
}

function formatAmount(plan: PlanResponse, cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: plan.currency.toUpperCase(),
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

function formatPrice(plan: PlanResponse): string {
  if (plan.price_cents === 0) return "Free";
  const monthly = `${formatAmount(plan, plan.price_cents)} / month`;
  return plan.price_cents_yearly > 0
    ? `${monthly} or ${formatAmount(plan, plan.price_cents_yearly)} / year`
    : monthly;
}

function formatBool(value: boolean): string {
  return value ? "Included" : "—";
}

const ROWS: { label: string; render: (plan: PlanResponse) => string }[] = [
  { label: "Price", render: formatPrice },
  { label: "Targets", render: (p) => formatLimit(p.targets_limit) },
  { label: "Scans / month", render: (p) => formatLimit(p.scans_per_month_limit) },
  { label: "Active-tier scanning", render: (p) => formatBool(p.active_tier_allowed) },
  { label: "Share links", render: (p) => formatBool(p.share_links_allowed) },
  { label: "Monitoring", render: (p) => p.monitoring_frequency ?? "—" },
  { label: "Monitors", render: (p) => formatLimit(p.monitors_limit) },
  { label: "API keys", render: (p) => formatLimit(p.api_keys_limit) },
  {
    label: "API rate limit",
    render: (p) => (p.api_rate_limit_per_minute === null ? "—" : `${p.api_rate_limit_per_minute}/min`),
  },
  { label: "White-label reports", render: (p) => formatBool(p.white_label_allowed) },
];

// Fixed to UTC so the date a customer sees does not shift with the viewer's zone.
function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default async function DashboardBillingPage() {
  const { getToken } = await auth();
  const token = await getToken({ template: JWT_TEMPLATE });
  if (!token) {
    redirect("/sign-in");
  }

  // The plan belongs to the active organisation, not to the person.
  const [org, plans] = await Promise.all([getActiveOrg(), api.listPlans()]);
  const current = await api.getOrgPlan(token, org.id);
  const currentPlanId = org.entitlements.plan_id;
  const canManageBilling = org.role === "owner" || org.role === "admin";
  const sortedPlans = PLAN_ORDER.map((id) => plans.find((plan) => plan.plan_id === id)).filter(
    (plan): plan is PlanResponse => plan !== undefined,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Billing</h1>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">
          Plan for {org.name}. Everyone in the organisation gets these limits.
        </p>
      </div>

      <section
        aria-labelledby="current-plan"
        className="space-y-2 rounded-md border border-black/10 dark:border-white/20 p-4 text-sm"
      >
        <h2 id="current-plan" className="text-lg font-semibold capitalize">
          {current.plan_id} plan
          {current.complimentary ? (
            <span className="ml-2 text-xs font-normal normal-case text-black/60 dark:text-white/65">
              complimentary, granted by NEXORA
            </span>
          ) : null}
        </h2>
        {current.current_period_end && !current.complimentary ? (
          <p>Renews or ends {day(current.current_period_end)}.</p>
        ) : null}
        {!current.linked_to_nexora ? (
          <p>
            Plans belong to a NEXORA organisation. Switch to one (or create it) in NEXORA, then choose its Vigilo
            plan in the NEXORA Console.
          </p>
        ) : canManageBilling ? (
          <p>
            Vigilo is billed with your other NEXORA products in the NEXORA Console. Buy, change or cancel the plan
            there; it applies here within a minute.{" "}
            <a href={current.manage_url} className="font-medium text-nx-link underline underline-offset-2">
              Open billing in the NEXORA Console
            </a>
          </p>
        ) : (
          <p>Only owners and admins of {org.name} can change its plan, in the NEXORA Console.</p>
        )}
      </section>

      <h2 id="plans" className="text-xl font-semibold">
        Vigilo plans
      </h2>
      <div
        tabIndex={0}
        role="region"
        aria-label="Vigilo plan comparison"
        className="relative overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nx-accent"
      >
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-black/10 dark:border-white/20">
              <th className="text-left py-2 pr-4 font-medium text-black/60 dark:text-white/60">
                Plan
              </th>
              {sortedPlans.map((plan) => (
                <th key={plan.plan_id} className="text-left py-2 px-4 font-semibold capitalize">
                  {plan.plan_id}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className="border-b border-black/10 dark:border-white/10">
                <td className="py-2 pr-4 text-black/60 dark:text-white/60">{row.label}</td>
                {sortedPlans.map((plan) => (
                  <td key={plan.plan_id} className="py-2 px-4">
                    {row.render(plan)}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td className="py-3 pr-4" />
              {sortedPlans.map((plan) => (
                <td key={plan.plan_id} className="py-3 px-4">
                  {plan.plan_id === currentPlanId ? (
                    <span className="text-xs text-black/60 dark:text-white/65">Current plan</span>
                  ) : plan.plan_id === "free" || !canManageBilling || !current.linked_to_nexora ? null : (
                    <a
                      href={current.manage_url}
                      className="text-sm font-medium text-nx-link underline underline-offset-2"
                    >
                      Choose {plan.plan_id} in the Console
                    </a>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <p className="text-xs text-black/60 dark:text-white/65 max-w-prose">
        Billed monthly or yearly in the NEXORA Console, with your other NEXORA products. Cancel there any time
        &mdash; you keep Pro until the end of the period you&rsquo;ve paid for.
      </p>
    </div>
  );
}
