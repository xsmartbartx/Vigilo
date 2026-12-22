import type { ReactNode } from "react";

/** The top of a dashboard page: title, one line under it, and buttons on the right. */
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** A short line over the title, only when it says something the nav does not. */
  eyebrow?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {eyebrow ? <p className="mb-1 text-xs font-medium text-nx-text-muted">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold tracking-tight break-words text-nx-text">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm text-nx-text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

/** One figure on a dashboard: what it is, the number, and a line of context. */
export function StatCard({ label, value, note }: { label: ReactNode; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="rounded-nx-lg border border-nx-border bg-nx-bg p-5 shadow-nx-card">
      <p className="text-sm text-nx-text-muted">{label}</p>
      <p className="mt-2 text-[1.75rem] leading-8 font-semibold tracking-tight tabular-nums text-nx-text">{value}</p>
      {note ? <p className="mt-2 text-xs text-nx-text-muted">{note}</p> : null}
    </div>
  );
}
