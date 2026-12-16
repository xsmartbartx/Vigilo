import Link from "next/link";
import { brand } from "../lib/brand";
import { NexoraFooter } from "./nexora/NexoraChrome";

// Vigilo's own policies, then the NEXORA footer (company links, copyright, theme switch).
export function Footer() {
  return (
    <>
      {/* A named region, not a <footer>: the NEXORA footer below is the page's one contentinfo. */}
      <section aria-label="About Vigilo" className="mt-auto border-t border-black/10 dark:border-white/10 px-6 py-6 text-sm text-black/60 dark:text-white/60">
        <nav aria-label="Vigilo policies" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <Link href="/trust" className="hover:underline">
            Trust and security
          </Link>
          <Link href="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:underline">
            Terms of Service
          </Link>
          <Link href="/cookies" className="hover:underline">
            Cookie Policy
          </Link>
          <Link href="/aup" className="hover:underline">
            Acceptable Use Policy
          </Link>
          <a href={`mailto:${brand.supportEmail}`} className="hover:underline">
            Contact
          </a>
        </nav>
      </section>
      <NexoraFooter />
    </>
  );
}
