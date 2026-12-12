"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { FiHeart, FiLink, FiLock, FiMessageCircle, FiX } from "react-icons/fi";
import type { Post } from "@/app/types/post";
import { apiFetch } from "@/utils/api";
import { categoryHref } from "@/utils/categories";
import { cldImage, cldVideo } from "@/utils/media";
import Dialog from "./modals/Dialog";

function Media({ post, detail }: { post: Post; detail: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  if (!post.media_url) return null;
  if (failed)
    return (
      <p className="rounded-xl bg-main p-4 text-center text-sm text-muted">
        This attachment couldn’t be loaded.
      </p>
    );

  if (post.media_type === "VIDEO") {
    return (
      <video
        controls
        playsInline
        preload="metadata"
        aria-label={post.title}
        src={cldVideo(post.media_url)}
        onError={() => setFailed(true)}
        className="max-h-[65vh] w-full rounded-xl bg-black"
      />
    );
  }

  const photo = (
    <Image
      alt={post.title}
      src={cldImage(post.media_url, 1440)}
      width={1200}
      height={800}
      unoptimized
      onError={() => setFailed(true)}
      className="max-h-[min(65vh,520px)] w-full rounded-xl bg-main object-contain"
    />
  );

  if (!detail)
    return (
      <Link className="block" href={`/posts/${post.id}`}>
        {photo}
      </Link>
    );
  return (
    <>
      <button
        className="block w-full cursor-zoom-in"
        aria-label="View full photo"
        onClick={() => dialog.current?.showModal()}
      >
        {photo}
      </button>
      <dialog
        ref={dialog}
        aria-label={post.title}
        className="mx-auto max-w-[95vw] rounded-xl bg-transparent backdrop:bg-slate-950/85"
      >
        <button
          aria-label="Close photo"
          className="absolute right-3 top-3 rounded-full bg-slate-900/75 p-2.5 text-white"
          onClick={() => dialog.current?.close()}
        >
          <FiX size={20} />
        </button>
        <Image
          alt={post.title}
          unoptimized
          src={cldImage(post.media_url, 2048)}
          width={2048}
          height={2048}
          className="max-h-[90dvh] w-auto object-contain"
        />
      </dialog>
    </>
  );
}

function CopyLink({ href }: { href: string }) {
  const [manualLink, setManualLink] = useState("");
  async function copy() {
    const url = new URL(href, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied. Only HeartBox members can open it.");
    } catch {
      setManualLink(url);
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="ml-auto flex items-center gap-2 py-2 hover:text-brand"
      >
        <FiLink size={17} aria-hidden /> Copy link
      </button>
      {manualLink && (
        <Dialog title="Copy link" onClose={() => setManualLink("")}>
          <p className="mb-3">
            Only members of this HeartBox can open the link.
          </p>
          <input
            readOnly
            aria-label="Relic link"
            className="hb-input"
            value={manualLink}
            onFocus={(e) => e.currentTarget.select()}
          />
        </Dialog>
      )}
    </>
  );
}

export default function PostCard({
  post,
  detail = false,
}: {
  post: Post;
  detail?: boolean;
}) {
  const { user_details: author, family_details: family } = post;
  const url = `/posts/${post.id}`;
  const [localLike, setLocalLike] = useState<boolean | null>(null);
  // Keep the button mounted and let refreshed server data take over once it
  // reflects this user's change. Other people's hearts can change meanwhile.
  if (localLike === post.is_liked) setLocalLike(null);
  const liked = localLike ?? post.is_liked;
  const likeCount = Math.max(
    0,
    post.likes_count + Number(liked) - Number(post.is_liked),
  );
  const [saving, setSaving] = useState(false);
  const date = new Date(post.datePosted);
  const longMessage =
    !detail &&
    (post.message.length > 350 || post.message.split("\n", 6).length > 5);
  const commentCount = post.comments_count;

  async function toggleLike() {
    if (saving) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/user/posts/${post.id}/like`, {
        method: liked ? "DELETE" : "POST",
      });
      if (!res.ok) throw new Error();
      setLocalLike(!liked);
    } catch {
      toast.error("Couldn’t update your like. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="hb-card px-4 pt-4 text-ink [overflow-wrap:anywhere] sm:px-6 sm:pt-5">
      <header className="mb-4 flex items-center gap-3">
        <Link
          href={`/profile/${author.id}`}
          aria-label={`View ${author.first_name}’s profile`}
          className="shrink-0"
        >
          <Image
            unoptimized
            src={cldImage(author.profile_picture, 96)}
            alt=""
            width={44}
            height={44}
            className="h-11 w-11 rounded-full bg-main object-cover"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <Link
              href={`/profile/${author.id}`}
              className="font-bold hover:text-brand"
            >
              {author.first_name} {author.last_name}
            </Link>
            <Link href={url} className="text-xs text-muted hover:underline">
              <time dateTime={post.datePosted} title={date.toLocaleString()}>
                {date.toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </time>
            </Link>
          </div>
          <Link
            href={`/families/${family.id}`}
            className="mt-0.5 inline-flex max-w-full items-center gap-1 text-sm font-semibold text-brand hover:underline"
          >
            <FiLock aria-hidden size={13} className="shrink-0" />
            {family.family_name}
          </Link>
        </div>
        {post.categories?.map(({ id, name }) => (
          <Link
            key={id}
            className="shrink-0 rounded-full bg-[var(--sky)] px-2.5 py-1.5 text-xs font-bold text-brand hover:underline"
            href={categoryHref(name)}
          >
            {name}
          </Link>
        ))}
      </header>
      <div className="space-y-3">
        {detail ? (
          <h1 className="text-2xl font-extrabold sm:text-3xl">{post.title}</h1>
        ) : (
          <h2 className="text-xl font-extrabold sm:text-2xl">
            <Link href={url} className="hover:text-brand">
              {post.title}
            </Link>
          </h2>
        )}
        {post.message && (
          <div>
            <p
              className={`whitespace-pre-wrap leading-relaxed ${longMessage ? "line-clamp-5" : ""}`}
            >
              {post.message}
            </p>
            {longMessage && (
              <Link
                href={url}
                className="text-sm font-bold text-brand hover:underline"
              >
                Read more
              </Link>
            )}
          </div>
        )}
        <Media post={post} detail={detail} />
      </div>
      <footer className="mt-4 flex items-center gap-5 border-t border-[var(--line)] py-2 text-sm font-semibold text-muted">
        <button
          aria-pressed={liked}
          aria-label={`${liked ? "Unlike" : "Like"} relic, ${likeCount} likes`}
          disabled={saving}
          onClick={toggleLike}
          className={`flex items-center gap-2 py-2.5 hover:text-berry ${liked ? "text-berry" : ""}`}
        >
          <FiHeart
            size={20}
            fill={liked ? "currentColor" : "none"}
            aria-hidden
          />
          {likeCount}
        </button>
        <Link
          href={detail ? "#comments" : `${url}#comments`}
          aria-label={`${commentCount} comments`}
          className="flex items-center gap-2 py-2.5 hover:text-brand"
        >
          <FiMessageCircle size={20} aria-hidden />
          {commentCount}
        </Link>
        <CopyLink href={url} />
      </footer>
    </article>
  );
}
