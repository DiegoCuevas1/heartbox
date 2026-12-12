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
      <div className="h-8 w-40 rounded-lg bg-[var(--tint)]" />
      <div className="hb-card space-y-4 p-6">
        <div className="h-5 w-2/3 rounded bg-[var(--tint)]" />
        <div className="h-4 w-1/3 rounded bg-[var(--tint)]" />
        <div className="h-40 rounded-xl bg-[var(--tint)]" />
      </div>
      <div className="hb-card space-y-4 p-6">
        <div className="h-5 w-1/2 rounded bg-[var(--tint)]" />
        <div className="h-40 rounded-xl bg-[var(--tint)]" />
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
      <div className="h-5 w-2/3 rounded bg-[var(--tint)]" />
      <div className="h-4 w-1/3 rounded bg-[var(--tint)]" />
      <div className="h-40 rounded-xl bg-[var(--tint)]" />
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
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="flex items-center gap-3 py-2">
          {index === 0 && <span className="sr-only">Loading…</span>}
          <div className="h-10 w-10 shrink-0 rounded-full bg-[var(--tint)]" />
          <div className="h-4 flex-1 rounded bg-[var(--tint)]" />
        </li>
      ))}
    </ul>
  );
}
