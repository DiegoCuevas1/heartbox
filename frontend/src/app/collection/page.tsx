"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useState } from "react";
import { FiBookOpen, FiChevronDown, FiGrid, FiPlay } from "react-icons/fi";
import { usePostFeed } from "@/hooks/usePostFeed";
import { RELIC_CATEGORIES } from "@/utils/categories";
import { cldImage } from "@/utils/media";
import LoadMore from "@/components/LoadMore";
import { CardSkeleton } from "@/components/PageSkeleton";

function Gallery({ path, filtered }: { path: string; filtered: boolean }) {
  const {
    posts,
    error,
    retry,
    isLoadingMore,
    loadMoreError,
    hasMore,
    loadMore,
  } = usePostFeed(path);
  if (error)
    return (
      <div role="alert" className="hb-card space-y-4 p-6">
        <p>Couldn’t load your relics.</p>
        <button className="hb-secondary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  if (!posts.length)
    return (
      <div className="hb-card px-6 py-12 text-center">
        <FiGrid className="mx-auto mb-4 text-brand" size={30} />
        <h2 className="text-xl">
          {filtered ? "No matching relics" : "Your collection starts here"}
        </h2>
        <p className="mt-2 text-muted">
          {filtered
            ? "Try another occasion or switch to All."
            : "Every relic shared in one of your HeartBoxes will appear here."}
        </p>
        {!filtered && (
          <Link href="/create-post" className="hb-button mt-5">
            Add a relic
          </Link>
        )}
      </div>
    );

  return (
    <>
      <div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 sm:gap-5">
        {posts.map((post) => (
          <Link
            href={"/posts/" + post.id}
            key={post.id}
            className="hb-card group min-w-0 overflow-hidden hover:border-brand"
          >
            <div className="relative grid aspect-square place-items-center bg-[var(--tint)] text-brand">
              {post.media_url && post.media_type === "IMAGE" ? (
                <Image
                  src={cldImage(post.media_url, 480)}
                  fill
                  unoptimized
                  className="object-cover"
                  alt=""
                />
              ) : post.media_type === "VIDEO" ? (
                <FiPlay size={38} aria-label="Video" />
              ) : (
                <div className="w-full min-w-0 p-4">
                  <FiBookOpen size={22} />
                  <p className="mt-2 line-clamp-3 break-words text-sm leading-relaxed">
                    {post.message}
                  </p>
                </div>
              )}
            </div>
            <div className="p-3.5">
              <h2 className="line-clamp-2 text-base tracking-tight group-hover:text-brand">
                {post.title}
              </h2>
              <p className="mt-1 truncate text-xs leading-5 text-muted">
                {post.user_details.first_name} ·{" "}
                {post.family_details.family_name}
              </p>
            </div>
          </Link>
        ))}
      </div>
      {hasMore && (
        <LoadMore
          isLoading={isLoadingMore}
          error={loadMoreError}
          onLoadMore={loadMore}
        />
      )}
    </>
  );
}

export default function Collection() {
  const [scope, setScope] = useState("all");
  const [category, setCategory] = useState("");
  const path = "/api/user/posts?" + new URLSearchParams({ scope, category });
  return (
    <div className="space-y-5">
      <h1 className="hb-title">My HeartBox</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-full bg-[var(--tint)] p-1">
          {["All", "Received", "Sent"].map((label) => (
            <button
              key={label}
              className="rounded-full px-4 py-2 text-sm font-bold text-muted aria-pressed:bg-[var(--surface)] aria-pressed:text-brand aria-pressed:shadow-sm"
              onClick={() => setScope(label.toLowerCase())}
              aria-pressed={scope === label.toLowerCase()}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative">
          <select
            className="hb-input cursor-pointer appearance-none py-2.5 pr-10 text-sm font-bold"
            aria-label="Filter collection by occasion"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All occasions</option>
            {RELIC_CATEGORIES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <FiChevronDown
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand"
          />
        </div>
      </div>
      <Suspense
        fallback={
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
            <CardSkeleton />
            <CardSkeleton />
            <div className="hidden sm:block">
              <CardSkeleton />
            </div>
          </div>
        }
      >
        <Gallery
          key={path}
          path={path}
          filtered={scope !== "all" || !!category}
        />
      </Suspense>
    </div>
  );
}
