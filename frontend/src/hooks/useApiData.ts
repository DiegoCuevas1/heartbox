"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { apiFetch } from "@/utils/api";

type SetData<T> = (next: T | ((current: T) => T)) => void;

export type ApiData<T> =
  | { data: T; error: false; setData: SetData<T>; retry: () => void }
  | { data: null; error: true; setData: SetData<T>; retry: () => void };

type Resource<T> = {
  version: number;
  status: "pending" | "ok" | "error";
  promise: Promise<T>;
  value?: T;
  listeners: Set<() => void>;
};

// Module-level cache so a suspended render's promise survives React's
// remount-on-retry, which lets the previous page stay visible until the new
// page's data is ready. Entries are revalidated on every mount (below) so data
// stays fresh without a page ever dropping to a loading state.
const cache = new Map<string, Resource<unknown>>();
// URLs whose first fetch no consumer has mounted against yet, so the mount
// right after the initial load doesn't immediately refetch the same data.
const firstLoad = new Set<string>();

function fetchJson<T>(url: string): Promise<T> {
  return apiFetch(url, { cache: "no-store" }).then(async (response) => {
    if (!response.ok) throw new Error();
    return (await response.json()) as T;
  });
}

function notify<T>(resource: Resource<T>) {
  resource.version += 1;
  resource.listeners.forEach((listener) => listener());
}

function resource<T>(url: string): Resource<T> {
  const cached = cache.get(url) as Resource<T> | undefined;
  if (cached) return cached;
  const entry: Resource<T> = {
    version: 0,
    status: "pending",
    promise: fetchJson<T>(url),
    listeners: new Set(),
  };
  firstLoad.add(url);
  entry.promise.then(
    (value) => {
      entry.status = "ok";
      entry.value = value;
      notify(entry);
    },
    () => {
      entry.status = "error";
      notify(entry);
    },
  );
  cache.set(url, entry as Resource<unknown>);
  return entry;
}

/** Refetch a cached URL, keeping the current value visible until it lands. */
function revalidate(url: string) {
  const entry = cache.get(url) as Resource<unknown> | undefined;
  if (!entry) return;
  fetchJson(url).then(
    (value) => {
      entry.status = "ok";
      entry.value = value;
      notify(entry);
    },
    () => {
      if (entry.status !== "ok") {
        entry.status = "error";
        notify(entry);
      }
    },
  );
}

/** Drop cached data for a URL so the next read refetches it. */
export function invalidate(url: string) {
  cache.delete(url);
}

/**
 * Fetch JSON for the active page.
 *
 * The first render suspends by throwing the in-flight promise, so React keeps
 * the previous page visible during a client navigation instead of swapping in a
 * loading state (see the `<Suspense>` boundary in `main-content.tsx`). A page
 * with cached data renders instantly and revalidates in the background. Errors
 * are returned to the caller, not thrown to the error boundary, so pages can
 * render their own retry UI.
 */
export function useApiData<T>(path: string): ApiData<T> {
  const [, setAttempt] = useState(0);
  const [override, setOverride] = useState<{ path: string; value: T } | null>(
    null,
  );
  const entry = resource<T>(path);

  const subscribe = useCallback(
    (listener: () => void) => {
      entry.listeners.add(listener);
      return () => {
        entry.listeners.delete(listener);
      };
    },
    [entry],
  );
  useSyncExternalStore(subscribe, () => entry.version, () => entry.version);

  useEffect(() => {
    if (firstLoad.has(path)) firstLoad.delete(path);
    else revalidate(path);
  }, [path]);

  const setData = useCallback<SetData<T>>(
    (next) => {
      setOverride((current) => {
        const base =
          current?.path === path ? current.value : (entry.value as T);
        return {
          path,
          value:
            typeof next === "function" ? (next as (value: T) => T)(base) : next,
        };
      });
    },
    [path, entry],
  );

  const retry = useCallback(() => {
    invalidate(path);
    setOverride(null);
    setAttempt((value) => value + 1);
  }, [path]);

  if (override?.path === path) {
    return { data: override.value, error: false, setData, retry };
  }
  if (entry.status === "error") {
    return { data: null, error: true, setData, retry };
  }
  if (entry.status === "pending") {
    throw entry.promise;
  }
  return { data: entry.value as T, error: false, setData, retry };
}
