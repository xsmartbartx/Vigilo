import type { HTMLAttributes } from "react";
import { cx } from "./cx";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={cx(
        // The padding has no specificity, so a table card can pass `p-0` and win.
        "rounded-nx-lg border border-nx-border bg-nx-bg [:where(&)]:p-6 shadow-nx-card",
        className,
      )}
    />
  );
}
