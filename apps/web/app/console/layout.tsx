import { DashboardShell } from "../../components/shell/DashboardShell";

export default function ConsoleLayout({ children }: LayoutProps<"/console">) {
  return <DashboardShell>{children}</DashboardShell>;
}
