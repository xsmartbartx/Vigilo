import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { api } from "../../../lib/api";
import { getActiveOrg } from "../../../lib/nexora/data";
import { TargetsManager } from "../../../components/dashboard/TargetsManager";
import { PageHeader } from "../../../components/ui";

const JWT_TEMPLATE = process.env.NEXT_PUBLIC_CLERK_JWT_TEMPLATE ?? "vigilo-api";

export default async function DashboardTargetsPage() {
  const { getToken } = await auth();
  const token = await getToken({ template: JWT_TEMPLATE });
  if (!token) {
    redirect("/sign-in");
  }

  const org = await getActiveOrg();
  const targets = await api.listTargets(token, org.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Targets"
        description="Sites this organisation scans. Verify one to unlock deeper checks and monitoring."
      />
      <TargetsManager initialTargets={targets} orgId={org.id} canAdd={org.role !== "viewer"} />
    </div>
  );
}
