import type { ReactNode } from "react";
import { ProductBar } from "../nexora/NexoraChrome";
import { Footer } from "../Footer";

// The NEXORA top bar with Vigilo's own nav under it, as every product page on onenexora.com.
export function SiteShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <ProductBar />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  );
}
