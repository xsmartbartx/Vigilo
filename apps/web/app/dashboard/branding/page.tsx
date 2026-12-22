import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { api } from "../../../lib/api";
import { getActiveOrg } from "../../../lib/nexora/data";
import { BrandingForm } from "../../../components/dashboard/BrandingForm";
import { PageHeader } from "../../../components/ui";

const JWT_TEMPLATE = process.env.NEXT_PUBLIC_CLERK_JWT_TEMPLATE ?? "vigilo-api";

export default async function DashboardBrandingPage() {
  const { getToken } = await auth();
  const token = await getToken({ template: JWT_TEMPLATE });
  if (!token) {
    redirect("/sign-in");
  }

  const org = await getActiveOrg();

  if (!org.entitlements.white_label_allowed) {
    return (
      <div className="space-y-6">
        <PageHeader title="Branding" description="Your logo, colour and footer on the reports you share." />
        <div className="rounded-nx-lg border border-nx-border bg-nx-bg p-4 text-sm">
          <p className="font-semibold">White-label reports</p>
          <p className="mt-1 text-nx-text-muted">
            Custom logo, color, and footer text on reports aren&apos;t included in the current
            plan.
          </p>
          <Link
            href="/dashboard/billing"
            className="mt-2 inline-block text-xs underline underline-offset-2"
          >
            View plans
          </Link>
        </div>
      </div>
    );
  }

  const profile = await api.getBrandingProfile(token, org.id);

  return (
    <div className="space-y-6">
      <PageHeader title="Branding" description="Your logo, colour and footer on the reports you share." />
      <BrandingForm
        initialProfile={profile}
        orgId={org.id}
        canEdit={org.role === "owner" || org.role === "admin"}
      />
    </div>
  );
}
