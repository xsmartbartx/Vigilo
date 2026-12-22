import type { NavIconName } from "./NavIcon";

export interface NavItem {
  label: string;
  href: string;
  icon: NavIconName;
  /** The heading the item sits under. Items without one come first, with no heading. */
  group?: string;
  /** Pages outside `href` that belong to this item. */
  also?: string;
}

const ITEMS: readonly NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: "overview" },
  { label: "Targets", href: "/dashboard/targets", icon: "targets", also: "/targets" },
  { label: "Branding", href: "/dashboard/branding", icon: "branding" },
  { label: "API keys", href: "/dashboard/api-keys", icon: "keys" },
  { label: "Members", href: "/console/members", icon: "members", group: "Organisation" },
  { label: "Usage", href: "/console/usage", icon: "usage", group: "Organisation" },
  { label: "Billing", href: "/dashboard/billing", icon: "billing", group: "Organisation" },
  { label: "Audit log", href: "/console/audit", icon: "audit", group: "Organisation" },
  { label: "New organisation", href: "/console/new-org", icon: "add", group: "Organisation" },
  { label: "Products", href: "/console", icon: "products", group: "NEXORA" },
  { label: "Account", href: "/console/account", icon: "account", group: "NEXORA" },
];

// Shown only when the API says the signed-in person is the platform owner. The page checks again.
const OWNER_ITEM: NavItem = {
  label: "All organizations",
  href: "/dashboard/owner",
  icon: "owner",
  group: "Platform owner",
};

export function navItems(isOwner: boolean): NavItem[] {
  return isOwner ? [...ITEMS, OWNER_ITEM] : [...ITEMS];
}

/**
 * The one item the visitor is on: its own path or a path below it, the longest match winning, so
 * "/dashboard/targets" marks Targets and not Overview as well.
 */
export function currentHref(pathname: string, items: readonly NavItem[]): string | null {
  let best: { href: string; length: number } | null = null;
  for (const { href, also } of items) {
    for (const path of also ? [href, also] : [href]) {
      const matches = pathname === path || pathname.startsWith(`${path}/`);
      if (matches && (best === null || path.length > best.length)) best = { href, length: path.length };
    }
  }
  return best?.href ?? null;
}

/** Items by heading, both in the order they were given. */
export function groupNavItems(items: readonly NavItem[]): { group: string | null; items: NavItem[] }[] {
  const groups = new Map<string | null, NavItem[]>();
  for (const item of items) {
    const key = item.group ?? null;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups].map(([group, grouped]) => ({ group, items: grouped }));
}
