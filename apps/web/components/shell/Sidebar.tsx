"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cx } from "../ui/cx";
import { currentHref, groupNavItems, navItems } from "./nav";
import { NavIcon } from "./NavIcon";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-nx-accent";

function SidebarNav({ isOwner, onNavigate }: { isOwner: boolean; onNavigate?: () => void }) {
  const items = navItems(isOwner);
  const current = currentHref(usePathname(), items);
  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      {groupNavItems(items).map(({ group, items: grouped }) => (
        <div key={group ?? ""}>
          {group ? <p className="px-3 pb-1.5 text-xs font-medium text-nx-text-muted">{group}</p> : null}
          <ul className="flex flex-col gap-0.5">
            {grouped.map((item) => {
              const active = item.href === current;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex h-9 items-center gap-3 rounded-nx-md px-3 text-sm font-medium transition-colors",
                      FOCUS,
                      active
                        ? "bg-nx-accent-soft text-nx-on-accent-soft"
                        : "text-nx-text-muted hover:bg-nx-surface hover:text-nx-text",
                    )}
                  >
                    <NavIcon name={item.icon} className="size-[18px] shrink-0" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** The nav down the left side, from `lg` up. Stays put under the two bars while the page scrolls. */
export function Sidebar({ isOwner }: { isOwner: boolean }) {
  return (
    <aside className="hidden w-60 shrink-0 border-r border-nx-border lg:block">
      <div className="sticky top-26 max-h-[calc(100vh-6.5rem)] overflow-y-auto px-3 py-6">
        <SidebarNav isOwner={isOwner} />
      </div>
    </aside>
  );
}

/**
 * The same nav below `lg`, behind a menu button. A native modal dialog, so the browser keeps focus
 * inside it, closes it on Escape and returns focus to the button.
 */
export function SidebarMenu({ isOwner }: { isOwner: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  // Widening the window past `lg` shows the sidebar; a menu left open would sit on top of it.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const onChange = () => {
      if (wide.matches) dialog.current?.close();
    };
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
        aria-label="Open menu"
        className={cx(
          "flex size-9 shrink-0 items-center justify-center rounded-nx-md border border-nx-border text-nx-text-muted hover:bg-nx-surface hover:text-nx-text lg:hidden",
          FOCUS,
        )}
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <dialog
        ref={dialog}
        aria-label="Menu"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-nx-text backdrop:bg-black/40"
      >
        {/* Everything beside the panel closes the menu. Keyboards have Escape and the button below. */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className="absolute inset-0 cursor-default"
          onClick={close}
        />
        <div className="relative flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-nx-border bg-nx-bg px-3 py-4">
          <button
            type="button"
            onClick={close}
            aria-label="Close menu"
            className={cx(
              "mb-4 flex size-9 shrink-0 items-center justify-center self-end rounded-nx-md text-nx-text-muted hover:bg-nx-surface hover:text-nx-text",
              FOCUS,
            )}
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <SidebarNav isOwner={isOwner} onNavigate={close} />
        </div>
      </dialog>
    </>
  );
}
