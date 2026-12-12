"use client";

import type { ReactNode } from "react";
import { usePostFeed } from "@/hooks/usePostFeed";
import PostCard from "@/components/postCard";
import LoadMore from "@/components/LoadMore";

type FeedProps = { path: string; empty: ReactNode };

export default function PostFeed(props: FeedProps) {
  return <Feed key={props.path} {...props} />;
}

function Feed({ path, empty }: FeedProps) {
  const {
    posts,
    error,
    retry,
    hasMore,
    loadMore,
    isLoadingMore,
    loadMoreError,
  } = usePostFeed(path);

  if (error) {
    return (
      <div className="hb-card space-y-4 p-8 text-center" role="alert">
        <p>We couldn’t load these relics.</p>
        <button type="button" className="hb-secondary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }

  if (!posts) {
    return (
      <div
        role="status"
        className="hb-card space-y-4 p-6 motion-safe:animate-pulse"
      >
        <span className="sr-only">Loading relics…</span>
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-full bg-slate-100" />
          <div className="h-4 w-1/3 rounded bg-slate-100" />
        </div>
        <div className="h-6 w-2/3 rounded bg-slate-100" />
        <div className="h-40 rounded-xl bg-slate-100" />
      </div>
    );
  }

  if (!posts.length) return empty;
  return (
    <div className="space-y-5">
      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
      {hasMore && (
        <LoadMore
          isLoading={isLoadingMore}
          error={loadMoreError}
          onLoadMore={loadMore}
        />
      )}
    </div>
  );
}
