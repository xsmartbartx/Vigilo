import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { NexoraHead } from "../components/nexora/NexoraChrome";
import { brand } from "../lib/brand";
import "./globals.css";

// Absolute URLs for social images need a base; WEB_APP_URL is the public origin.
const siteUrl = process.env.WEB_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: brand.name,
  description: brand.shortDescription,
  openGraph: { siteName: brand.name, type: "website" },
};

// The Clerk application can be shared with other products (its own name
// would otherwise appear as "Sign in to <that app>"), so every string that
// interpolates {{applicationName}} is overridden with this brand's name.
const continueTo = `to continue to ${brand.name}`;
const clerkLocalization = {
  signIn: {
    start: {
      title: `Sign in to ${brand.name}`,
      titleCombined: `Continue to ${brand.name}`,
      alternativePhoneCodeProvider: { title: `Sign in to ${brand.name} with {{provider}}` },
    },
    alternativePhoneCodeProvider: { subtitle: continueTo },
    emailCode: { subtitle: continueTo },
    emailCodeMfa: { subtitle: continueTo },
    emailLink: { subtitle: continueTo },
    emailLinkMfa: { subtitle: continueTo },
    phoneCode: { subtitle: continueTo },
    ssoBypass: { code: { subtitle: continueTo } },
  },
  signUp: {
    start: {
      alternativePhoneCodeProvider: { title: `Sign up to ${brand.name} with {{provider}}` },
    },
    emailLink: { subtitle: continueTo },
  },
  organizationList: { subtitle: continueTo },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // `dynamic`: every page is rendered per request so Clerk's scripts get the CSP nonce from proxy.ts.
    <ClerkProvider dynamic localization={clerkLocalization}>
      {/* The NEXORA theme script sets data-nx-theme on <html> before React hydrates. */}
      <html lang="en" className="h-full antialiased" suppressHydrationWarning>
        <head>
          <NexoraHead />
        </head>
        <body className="min-h-full flex flex-col bg-background text-foreground">
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
