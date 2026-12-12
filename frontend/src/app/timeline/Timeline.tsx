"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiChevronDown, FiImage, FiPlus } from "react-icons/fi";
import { CardSkeleton } from "@/components/PageSkeleton";
import { useFamilies } from "@/context/FamilyContext";
import { RELIC_CATEGORIES, categoryHref } from "@/utils/categories";
import PostFeed from "./PostFeed";

function EmptyTimeline({ category }: { category?: string }) {
  const { families, loading, error, refreshFamilies } = useFamilies();
  if (loading) return <CardSkeleton />;
  if (error) {
    return (
      <div className="hb-card space-y-3 p-6 text-center" role="alert">
        <p>{error}</p>
        <button className="hb-secondary" onClick={refreshFamilies}>
          Try again
        </button>
      </div>
    );
  }

  const canPost = families.length > 0;
  const createUrl = category
    ? `/create-post?category=${encodeURIComponent(category)}`
    : "/create-post";
  return (
    <section className="hb-card flex flex-col items-center px-6 py-14 text-center">
      <div aria-hidden className="relative mb-7 mt-2">
        <div className="absolute inset-0 -translate-x-3 -rotate-12 rounded-lg bg-rose-100 ring-4 ring-white" />
        <div className="relative flex h-20 w-20 rotate-6 items-center justify-center rounded-lg border-4 border-b-[14px] border-white bg-blue-100 shadow-md">
          <FiImage size={34} className="text-brand" />
        </div>
      </div>
      <h2 className="text-2xl font-bold text-ink">
        {!canPost
          ? "Start your first HeartBox"
          : category
            ? `No ${category} relics yet`
            : "Add your first relic"}
      </h2>
      <p className="mb-6 mt-2 max-w-sm text-muted">
        {canPost
          ? "Share a favorite photo, a family recipe or the story behind a tradition."
          : "Create a private space for your family or join one with an invite code. Your shared memories will appear here."}
      </p>
      <Link
        href={canPost ? createUrl : "/families/add-family"}
        className="hb-button"
      >
        <FiPlus aria-hidden size={18} />{" "}
        {canPost ? "Add a relic" : "Create or join a HeartBox"}
      </Link>
    </section>
  );
}

export default function Timeline({ category }: { category?: string }) {
  const router = useRouter();
  const path = category
    ? `/api/user/posts/category/${encodeURIComponent(category.toLowerCase().replace(/ /g, "-"))}/`
    : "/api/user/posts";

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="hb-title">
          {category ? `${category} relics` : "Timeline"}
        </h1>
        {category && (
          <Link
            className="hb-button"
            href={`/create-post?category=${encodeURIComponent(category)}`}
          >
            <FiPlus aria-hidden size={18} /> Add a relic
          </Link>
        )}
        <div
          className={
            category ? "flex w-full items-center justify-between gap-2" : ""
          }
        >
          {category && (
            <Link
              className="text-sm font-bold text-brand hover:underline"
              href="/timeline"
            >
              ← Timeline
            </Link>
          )}
          <div className="relative">
            <select
              aria-label="Filter timeline by occasion"
              className="cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-4 pr-10 text-sm font-semibold text-ink hover:border-brand"
              value={category ?? ""}
              onChange={(event) => {
                const name = event.target.value;
                router.push(name ? categoryHref(name) : "/timeline");
              }}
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
      </div>
      <PostFeed path={path} empty={<EmptyTimeline category={category} />} />
    </>
  );
}
