/**
 * Layout-preserving placeholders shown while a page's data loads, so a
 * navigation never collapses to a bare "Loading…" line.
 */
export default function PageSkeleton() {
  return (
    <div
      role="status"
      className="space-y-5 motion-safe:animate-pulse"
      aria-label="Loading page"
    >
      <span className="sr-only">Loading…</span>
      <div className="h-8 w-40 rounded-lg bg-slate-100" />
      <div className="hb-card space-y-4 p-6">
        <div className="h-5 w-2/3 rounded bg-slate-100" />
        <div className="h-4 w-1/3 rounded bg-slate-100" />
        <div className="h-40 rounded-xl bg-slate-100" />
      </div>
      <div className="hb-card space-y-4 p-6">
        <div className="h-5 w-1/2 rounded bg-slate-100" />
        <div className="h-40 rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}

/** A single card-shaped placeholder for content that loads inside a card. */
export function CardSkeleton() {
  return (
    <div
      role="status"
      className="hb-card space-y-4 p-6 motion-safe:animate-pulse"
      aria-label="Loading"
    >
      <span className="sr-only">Loading…</span>
      <div className="h-5 w-2/3 rounded bg-slate-100" />
      <div className="h-4 w-1/3 rounded bg-slate-100" />
      <div className="h-40 rounded-xl bg-slate-100" />
    </div>
  );
}

/** Rows of avatar-plus-line placeholders for lists and sidebars. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <ul
      role="status"
      aria-label="Loading"
      className="space-y-2 motion-safe:animate-pulse"
    >
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="flex items-center gap-3 py-2">
          <div className="h-10 w-10 shrink-0 rounded-full bg-slate-100" />
          <div className="h-4 flex-1 rounded bg-slate-100" />
        </li>
      ))}
    </ul>
  );
}
