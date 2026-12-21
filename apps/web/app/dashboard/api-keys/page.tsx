import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { api } from "../../../lib/api";
import { getActiveOrg } from "../../../lib/nexora/data";
import { ApiKeysManager } from "../../../components/dashboard/ApiKeysManager";
import { PageHeader } from "../../../components/ui";

const JWT_TEMPLATE = process.env.NEXT_PUBLIC_CLERK_JWT_TEMPLATE ?? "vigilo-api";

export default async function DashboardApiKeysPage() {
  const { getToken } = await auth();
  const token = await getToken({ template: JWT_TEMPLATE });
  if (!token) {
    redirect("/sign-in");
  }

  const org = await getActiveOrg();
  if (org.role !== "owner" && org.role !== "admin") {
    return (
      <div className="space-y-6">
        <PageHeader
          title="API keys"
          description={`Only owners and admins of ${org.name} can manage its API keys.`}
        />
      </div>
    );
  }

  const keys = await api.listApiKeys(token, org.id);

  return (
    <div className="space-y-6">
      <PageHeader title="API keys" description="For scripts and CI. Each key works only for the scopes you give it." />
      <ApiKeysManager initialKeys={keys} orgId={org.id} />
    </div>
  );
}
