import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ApiError, api } from "../../../lib/api";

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
      <div>
        <p className="text-sm text-black/60 dark:text-white/60">
          Platform owner
        </p>
        <h1 className="text-2xl font-bold mt-1">All organizations</h1>
        <p className="text-xs text-black/60 dark:text-white/60 mt-1">
          Every view here is recorded in the audit trail.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-black/10 dark:border-white/20 p-3"
          >
            <dt className="text-xs text-black/60 dark:text-white/60">
              {stat.label}
            </dt>
            <dd className="text-xl font-semibold tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <form className="flex gap-2" action="/dashboard/owner">
        <label htmlFor="owner-q" className="sr-only">
          Search organizations
        </label>
        <input
          id="owner-q"
          name="q"
          defaultValue={q}
          placeholder="Name, slug or owner email"
          className="flex-1 rounded-md border border-black/10 dark:border-white/20 bg-transparent px-3 py-1.5 text-sm"
        />
        <button
          type="submit"
          className="rounded-md border border-black/10 dark:border-white/20 px-3 py-1.5 text-sm font-medium"
        >
          Search
        </button>
      </form>

      {orgs.items.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">
          No organizations match.
        </p>
      ) : (
        <ul className="divide-y divide-black/10 dark:divide-white/20 rounded-lg border border-black/10 dark:border-white/20">
          {orgs.items.map((org) => (
            <li key={org.id}>
              <Link
                href={`/dashboard/owner/${org.id}`}
                className="block p-3 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <span className="font-medium">{org.name}</span>
                {org.personal ? (
                  <span className="ml-2 text-xs text-black/60 dark:text-white/60">
                    personal
                  </span>
                ) : null}
                <span className="block text-xs text-black/60 dark:text-white/60">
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
