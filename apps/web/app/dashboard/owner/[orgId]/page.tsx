import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ApiError, api } from "../../../../lib/api";

const JWT_TEMPLATE = process.env.NEXT_PUBLIC_CLERK_JWT_TEMPLATE ?? "vigilo-api";

// One organisation, as the platform owner sees it. The read is recorded in that
// organisation's own audit trail.
export default async function OwnerOrgPage({
  params,
}: PageProps<"/dashboard/owner/[orgId]">) {
  const { getToken } = await auth();
  const token = await getToken({ template: JWT_TEMPLATE });
  if (!token) redirect("/sign-in");

  const { orgId } = await params;
  let org;
  try {
    org = await api.ownerOrg(token, orgId);
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.status === 422)
    )
      notFound();
    throw error;
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/owner"
          className="text-sm text-nx-text-muted hover:underline"
        >
          All organizations
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{org.name}</h1>
        <p className="text-xs text-nx-text-muted mt-1">
          {org.slug} · created{" "}
          {new Date(org.created_at).toLocaleDateString("en-GB")}
          {org.personal ? " · personal" : ""}
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Members</h2>
        <ul className="divide-y divide-nx-border rounded-nx-lg border border-nx-border bg-nx-bg text-sm">
          {org.members.map((member) => (
            <li key={member.email} className="flex justify-between p-3">
              <span>{member.email}</span>
              <span className="capitalize text-nx-text-muted">
                {member.role}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Targets</h2>
        {org.targets.length === 0 ? (
          <p className="text-sm text-nx-text-muted">
            No targets yet.
          </p>
        ) : (
          <ul className="divide-y divide-nx-border rounded-nx-lg border border-nx-border bg-nx-bg text-sm">
            {org.targets.map((target) => (
              <li key={target.origin} className="flex justify-between p-3">
                <span className="break-all">{target.origin}</span>
                <span className="text-nx-text-muted">
                  {target.verification}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
