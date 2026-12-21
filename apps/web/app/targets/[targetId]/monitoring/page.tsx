import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { AlertTimeline } from "../../../../components/monitoring/AlertTimeline";
import { BadgeEmbed } from "../../../../components/monitoring/BadgeEmbed";
import { MonitorPanel } from "../../../../components/monitoring/MonitorPanel";
import { ScoreHistoryChart } from "../../../../components/monitoring/ScoreHistoryChart";
import { api, ApiError } from "../../../../lib/api";
import { PageHeader } from "../../../../components/ui";

const JWT_TEMPLATE = process.env.NEXT_PUBLIC_CLERK_JWT_TEMPLATE ?? "vigilo-api";

export default async function TargetMonitoringPage({
  params,
}: {
  params: Promise<{ targetId: string }>;
}) {
  const { targetId } = await params;

  const { userId, getToken } = await auth();
  if (!userId) {
    redirect("/sign-in");
  }

  const token = await getToken({ template: JWT_TEMPLATE });
  if (!token) {
    redirect("/sign-in");
  }

  let target;
  try {
    target = await api.getTarget(targetId, token);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const [account, monitor, scores, alerts] = await Promise.all([
    api.getMe(token),
    api.getTargetMonitor(targetId, token).catch((err) => {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }),
    api.getTargetScoreHistory(targetId, token),
    api.getTargetAlerts(targetId, token),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <Link href="/dashboard/targets" className="text-nx-link underline underline-offset-2">
            All targets
          </Link>
        }
        title="Monitoring"
        description={<span className="break-all">{target.origin}</span>}
      />

        <MonitorPanel
          targetId={targetId}
          initialMonitor={monitor}
          entitlements={target.org_entitlements ?? account.entitlements}
        />
        <ScoreHistoryChart scores={scores} />
        <AlertTimeline alerts={alerts} />
        <BadgeEmbed targetId={targetId} />
    </div>
  );
}
