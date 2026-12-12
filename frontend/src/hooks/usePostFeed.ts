"use client";

import { useCallback, useState } from "react";
import { apiFetch } from "@/utils/api";
import type { Post } from "@/app/types/post";
import { useApiData } from "./useApiData";

const PAGE_SIZE = 20;

/** Mounted with a key matching the feed URL, so cursors never span filters. */
export function usePostFeed(path: string) {
  const url = path + (path.includes("?") ? "&" : "?") + "limit=" + PAGE_SIZE;
  const { data, setData, error, retry } = useApiData<Post[]>(url);
  // Pending requests suspend. Failed requests still have null data.
  const posts = data ?? [];
  const [isLoadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [reachedEnd, setReachedEnd] = useState(false);
  const cursor = posts.at(-1)?.id;
  const hasMore = posts.length >= PAGE_SIZE && !reachedEnd;

  const loadMore = useCallback(async () => {
    if (!hasMore || !cursor || isLoadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const res = await apiFetch(`${url}&before=${cursor}`);
      if (!res.ok) throw new Error();
      const page: Post[] = await res.json();
      setData((previous) => [...previous, ...page]);
      setReachedEnd(page.length < PAGE_SIZE);
    } catch {
      setLoadMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [cursor, hasMore, isLoadingMore, setData, url]);

  return {
    posts,
    error,
    retry,
    hasMore,
    isLoadingMore,
    loadMore,
    loadMoreError,
  };
}
