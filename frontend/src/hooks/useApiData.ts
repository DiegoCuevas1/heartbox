"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { apiFetch } from "@/utils/api";

type SetData<T> = (next: T | ((current: T) => T)) => void;
type Result<T> = { data: T; error: false } | { data: null; error: true };
export type ApiData<T> = Result<T> & { setData: SetData<T>; retry: () => void };

type Snapshot<T> = Result<T> | { pending: Promise<void> };

async function fetchJson<T>(url: string, signal: AbortSignal) {
  const response = await apiFetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw new Error();
  return (await response.json()) as T;
}

function createResource<T>(url: string) {
  const listeners = new Set<() => void>();
  let snapshot: Snapshot<T>;
  let request: AbortController | undefined;
  let stale = false;

  function publish(value: Snapshot<T>) {
    snapshot = value;
    listeners.forEach((listener) => listener());
  }

  function load(background = false) {
    request?.abort();
    const current = new AbortController();
    request = current;
    const pending = fetchJson<T>(url, current.signal).then(
      (data) => {
        if (request === current) {
          request = undefined;
          publish({ data, error: false });
        }
      },
      () => {
        // Revoked permissions must replace even a previously successful value.
        if (request === current) {
          request = undefined;
          publish({ data: null, error: true });
        }
      },
    );
    if (!background) publish({ pending });
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    if (stale && !request) load(true);
    stale = false;
    return () => {
      listeners.delete(listener);
      // A Strict Mode unmount/remount in the same turn isn't a new visit.
      queueMicrotask(() => {
        if (!listeners.size) stale = true;
      });
    };
  }

  const setData: SetData<T> = (next) => {
    if ("pending" in snapshot || snapshot.error) return;
    // An earlier background read cannot overwrite a newer local mutation.
    request?.abort();
    request = undefined;
    const data =
      typeof next === "function"
        ? (next as (current: T) => T)(snapshot.data)
        : next;
    publish({ data, error: false });
  };

  load();
  return {
    subscribe,
    getSnapshot: () => snapshot,
    setData,
    retry: () => load(),
    active: () => listeners.size > 0,
    stale: () => stale,
    cancel: () => {
      request?.abort();
      request = undefined;
    },
  };
}

type Resource<T> = ReturnType<typeof createResource<T>>;

// Owned by the keyed signed-in provider, never shared across accounts or SSR.
export function createApiCache() {
  const entries = new Map<string, Resource<unknown>>();

  function invalidate(url: string) {
    const entry = entries.get(url);
    if (!entry) return;
    if (entry.active()) entry.retry();
    else {
      entry.cancel();
      entries.delete(url);
    }
  }

  function read<T>(url: string) {
    const existing = entries.get(url);
    if (existing) {
      // Recheck access before revealing an individual private record again.
      if (
        existing.stale() &&
        /^\/api\/user\/(posts\?postId=|users\?|comments\?)/.test(url)
      ) {
        invalidate(url);
      } else {
        return existing as Resource<T>;
      }
    }
    // Keep abandoned searches and long browsing sessions bounded.
    if (entries.size >= 64) {
      for (const [path, entry] of entries) {
        if (entry.stale()) {
          invalidate(path);
          break;
        }
      }
    }
    const entry = createResource<T>(url);
    entries.set(url, entry as Resource<unknown>);
    return entry;
  }

  return {
    read,
    invalidate,
    clear: () => entries.forEach((_, url) => invalidate(url)),
  };
}

export const ApiCacheContext = createContext<ReturnType<
  typeof createApiCache
> | null>(null);

/** Suspend on first read and explicit retry. Failed reads use each page's error UI. */
export function useApiData<T>(path: string): ApiData<T> {
  const cache = useContext(ApiCacheContext);
  if (!cache) throw new Error("Signed-in data provider is missing");
  const entry = cache.read<T>(path);
  const snapshot = useSyncExternalStore(
    entry.subscribe,
    entry.getSnapshot,
    entry.getSnapshot,
  );
  if ("pending" in snapshot) throw snapshot.pending;
  return { ...snapshot, setData: entry.setData, retry: entry.retry };
}
