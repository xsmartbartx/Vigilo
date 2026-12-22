import type { ComponentProps } from "react";
import Link from "next/link";
import { cx } from "./cx";

/** A link that looks like a small `Button`: it goes to a page, a `Button` does something. */
export function ButtonLink({
  variant = "secondary",
  className,
  ...rest
}: ComponentProps<typeof Link> & { variant?: "primary" | "secondary" }) {
  return (
    <Link
      {...rest}
      className={cx(
        "inline-flex h-9 items-center rounded-nx-md px-4 text-sm font-medium transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nx-accent",
        variant === "primary"
          ? "bg-nx-accent text-nx-on-accent shadow-sm hover:brightness-110"
          : "border border-nx-border-input bg-nx-bg text-nx-text hover:bg-nx-surface",
        className,
      )}
    />
  );
}
