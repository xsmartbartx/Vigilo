import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { UserButton } from "@clerk/nextjs";
import { brand } from "../../lib/brand";
import { getActiveOrg, isPlatformOwner, listMyOrgs } from "../../lib/nexora/data";
import { OrgSwitcher } from "../console/OrgSwitcher";
import { GlobalBar } from "../nexora/NexoraChrome";
import { Sidebar, SidebarMenu } from "./Sidebar";

/**
 * The frame of every signed-in page (/dashboard, /console, /targets): the NEXORA bar, Vigilo's
 * header with the organisation switcher, and the nav down the left side.
 */
export async function DashboardShell({ children }: { children: ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const [orgs, active, isOwner] = await Promise.all([listMyOrgs(), getActiveOrg(), isPlatformOwner()]);

  return (
    <>
      <GlobalBar />
      <header className="sticky top-12 z-40 border-b border-nx-border bg-nx-bg">
        <div className="flex h-14 items-center gap-3 px-4 sm:gap-4 sm:px-6">
          <SidebarMenu isOwner={isOwner} />
          <Link href="/dashboard" className="hidden font-semibold text-nx-text sm:block">
            {brand.name}
          </Link>
          <span aria-hidden="true" className="hidden h-5 w-px bg-nx-border sm:block" />
          <OrgSwitcher orgs={orgs} active={active} />
          <div className="ml-auto flex shrink-0 items-center">
            <UserButton />
          </div>
        </div>
      </header>
      <div className="flex flex-1">
        <Sidebar isOwner={isOwner} />
        <main id="main" className="nexora-app min-w-0 flex-1">
          <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </>
  );
}
