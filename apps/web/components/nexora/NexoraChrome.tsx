import type { HTMLAttributes } from "react";
import { headers } from "next/headers";

/*
 * The NEXORA top bar and footer, shared with onenexora.com: public/nexora-chrome/ is a copy of
 * the vendored chrome that the NEXORA repository builds (npm run vendor -w @nexora/chrome; see
 * its README). Do not edit those files; copy a new build over them.
 *
 * The elements render their own content in the browser, so React owns only the empty element:
 * `dangerouslySetInnerHTML` keeps React from hydrating (and removing) what the element renders.
 */

type ChromeElementProps = HTMLAttributes<HTMLElement> &
  Record<`${string}-${string}` | "product" | "sections", string | undefined>;

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "nexora-bar": Partial<ChromeElementProps>;
      "nexora-footer": Partial<ChromeElementProps>;
    }
  }
}

const EMPTY = { __html: "" };

// Vigilo is a site and an app on one origin, so no saved choice follows the device (ADR-0020).
const FALLBACK = "system";

/** In <head>: the theme script first (sets data-nx-theme before paint), the CSS, the elements. */
export async function NexoraHead() {
  // proxy.ts sets the CSP nonce in production; with 'strict-dynamic' a script needs it.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      {/* Blocking on purpose, like next-themes: the theme must be set before the first paint. */}
      {/* eslint-disable-next-line @next/next/no-sync-scripts */}
      <script src="/nexora-chrome/nexora-theme-system.js" nonce={nonce} />
      <link rel="stylesheet" href="/nexora-chrome/nexora-chrome.css" />
      <script src="/nexora-chrome/nexora-chrome.js" nonce={nonce} defer />
    </>
  );
}

const SECTIONS = JSON.stringify([
  { label: "How it works", href: "/#how" },
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/pricing" },
  { label: "FAQ", href: "/#faq" },
]);

/** The NEXORA bar with Vigilo's own nav under it: the marketing and legal pages. */
export function ProductBar() {
  return (
    <nexora-bar
      product="Vigilo"
      product-href="/"
      sections={SECTIONS}
      open-label="Open Vigilo"
      open-href="/dashboard"
      theme-fallback={FALLBACK}
      dangerouslySetInnerHTML={EMPTY}
      suppressHydrationWarning
    />
  );
}

/** The NEXORA bar alone, above an app header that has its own nav (dashboard, console). */
export function GlobalBar() {
  return (
    <nexora-bar
      theme-fallback={FALLBACK}
      dangerouslySetInnerHTML={EMPTY}
      suppressHydrationWarning
    />
  );
}

export function NexoraFooter() {
  return (
    <nexora-footer
      theme-fallback={FALLBACK}
      dangerouslySetInnerHTML={EMPTY}
      suppressHydrationWarning
    />
  );
}
