"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/utils/api";

/** Fetch JSON for the active page, discarding stale requests on navigation. */
export function useApiData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const response = await apiFetch(path, { signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const value: T = await response.json();
        if (!signal.aborted) setData(value);
      } catch {
        if (!signal.aborted) setError(true);
      }
    }
    load();
    return () => controller.abort();
  }, [path, attempt]);

  function retry() {
    setError(false);
    setAttempt((value) => value + 1);
  }

  return { data, setData, error, retry };
}
