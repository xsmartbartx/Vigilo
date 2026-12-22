import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ApiError, api } from "../../../lib/api";
import { Button, PageHeader, StatCard } from "../../../components/ui";
import { FIELD } from "../../../components/ui/field";

const JWT_TEMPLATE = process.env.NEXT_PUBLIC_CLERK_JWT_TEMPLATE ?? "vigilo-api";

// The platform owner's view of every organisation. The API decides who gets in (the pinned
// Clerk user ID) and records each read in the audit trail; anyone else gets a 404 here too.
export default async function OwnerPage({
  searchParams,
}: PageProps<"/dashboard/owner">) {
  const { getToken } = await auth();
  const token = await getToken({ template: JWT_TEMPLATE });
  if (!token) redirect("/sign-in");

  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const offset =
    Number(typeof params.offset === "string" ? params.offset : 0) || 0;

  let overview, orgs;
  try {
    [overview, orgs] = await Promise.all([
      api.ownerOverview(token),
      api.ownerOrgs(token, { q, offset }),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  const stats = [
    { label: "Accounts", value: overview.accounts },
    { label: "Organizations", value: overview.organizations },
    { label: "Targets", value: overview.targets },
    { label: "Scans, last 30 days", value: overview.scans_last_30_days },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform owner"
        title="All organizations"
        description="Every view here is recorded in the audit trail."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} label={stat.label} value={stat.value.toLocaleString("en-US")} />
        ))}
      </div>

      <form className="flex gap-2" action="/dashboard/owner">
        <label htmlFor="owner-q" className="sr-only">
          Search organizations
        </label>
        <input
          id="owner-q"
          name="q"
          defaultValue={q}
          placeholder="Name, slug or owner email"
          className={`min-w-0 flex-1 ${FIELD}`}
        />
        <Button type="submit" size="sm" variant="secondary">
          Search
        </Button>
      </form>

      {orgs.items.length === 0 ? (
        <p className="text-sm text-nx-text-muted">
          No organizations match.
        </p>
      ) : (
        <ul className="divide-y divide-nx-border rounded-nx-lg border border-nx-border bg-nx-bg">
          {orgs.items.map((org) => (
            <li key={org.id}>
              <Link
                href={`/dashboard/owner/${org.id}`}
                className="block p-3 hover:bg-nx-surface"
              >
                <span className="font-medium">{org.name}</span>
                {org.personal ? (
                  <span className="ml-2 text-xs text-nx-text-muted">
                    personal
                  </span>
                ) : null}
                <span className="block text-xs text-nx-text-muted">
                  {org.owner_email ?? "no owner"} · {org.members} member
                  {org.members === 1 ? "" : "s"} · {org.targets} target
                  {org.targets === 1 ? "" : "s"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-between text-sm">
        {offset > 0 ? (
          <Link
            href={{
              pathname: "/dashboard/owner",
              query: { q, offset: Math.max(0, offset - 50) },
            }}
            className="underline underline-offset-2"
          >
            Previous
          </Link>
        ) : (
          <span />
        )}
        {orgs.next_offset !== null ? (
          <Link
            href={{
              pathname: "/dashboard/owner",
              query: { q, offset: orgs.next_offset },
            }}
            className="underline underline-offset-2"
          >
            Next
          </Link>
        ) : null}
      </div>
    </div>
  );
}
