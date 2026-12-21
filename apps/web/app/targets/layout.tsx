import type { ReactNode } from "react";
import { DashboardShell } from "../../components/shell/DashboardShell";

export default function TargetsLayout({ children }: { children: ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
