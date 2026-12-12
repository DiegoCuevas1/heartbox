"use client";

import { useEffect, useRef } from "react";

type LoadMoreProps = {
  isLoading: boolean;
  error: boolean;
  onLoadMore: () => void;
};

/** Auto-load until an error, then wait for an explicit retry. */
export default function LoadMore({
  isLoading,
  error,
  onLoadMore,
}: LoadMoreProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (
      !node ||
      isLoading ||
      error ||
      typeof IntersectionObserver === "undefined"
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          observer.disconnect();
          onLoadMore();
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [isLoading, error, onLoadMore]);

  return (
    <div className="space-y-2 text-center">
      {error && (
        <p role="alert" className="text-muted">
          Couldn’t load more relics.
        </p>
      )}
      <button
        ref={ref}
        type="button"
        onClick={onLoadMore}
        disabled={isLoading}
        className="hb-secondary"
      >
        {isLoading ? "Loading…" : error ? "Try again" : "Load more relics"}
      </button>
    </div>
  );
}
