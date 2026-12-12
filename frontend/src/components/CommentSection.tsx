"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { FiCornerDownRight } from "react-icons/fi";
import type { Comment } from "@/app/types/comment";
import { useUserContext } from "@/context/AuthContext";
import { useApiData } from "@/hooks/useApiData";
import { apiError, apiFetch } from "@/utils/api";
import { cldImage } from "@/utils/media";
import ConfirmDialog from "./modals/ConfirmDialog";

function countComments(items: Comment[]): number {
  return items.reduce((n, item) => n + 1 + countComments(item.replies), 0);
}

function updateThread(
  items: Comment[],
  id: number,
  reply?: Comment,
): Comment[] {
  return items.flatMap((item) => {
    if (item.id === id)
      return reply ? [{ ...item, replies: [...item.replies, reply] }] : [];
    if (!item.replies.length) return [item];
    return [{ ...item, replies: updateThread(item.replies, id, reply) }];
  });
}

function Composer({
  parent,
  busy,
  onSubmit,
  onCancel,
}: {
  parent?: Comment;
  busy: boolean;
  onSubmit: (message: string, parentId?: number) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [message, setMessage] = useState("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !message.trim()) return;
    if (await onSubmit(message.trim(), parent?.id)) setMessage("");
  }
  return (
    <form onSubmit={send} className="space-y-2">
      <textarea
        autoFocus={!!parent}
        aria-label={
          parent
            ? `Reply to ${parent.user_details.first_name}`
            : "Write a comment"
        }
        placeholder={parent ? "Write a reply…" : "Write a comment…"}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        disabled={busy}
        className="hb-input block resize-y"
        rows={2}
        maxLength={5000}
        required
      />
      <div className="flex flex-wrap justify-end gap-2">
        {parent && (
          <button
            type="button"
            className="hb-secondary"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="hb-button"
          disabled={busy || !message.trim()}
        >
          {parent ? "Post reply" : "Comment"}
        </button>
      </div>
    </form>
  );
}

type CommentSectionProps = {
  postId: number;
  authorId: string;
  onCountChange: (count: number) => void;
};

export default function CommentSection({
  postId,
  authorId,
  onCountChange,
}: CommentSectionProps) {
  const { user } = useUserContext();
  const {
    data: comments,
    setData,
    error,
    retry,
  } = useApiData<Comment[]>(`/api/user/comments?postId=${postId}`);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Comment | null>(null);
  const [busy, setBusy] = useState(false);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    if (window.location.hash === "#comments") section.current?.scrollIntoView();
  }, []);

  async function addComment(message: string, parentId?: number) {
    if (!comments || busy) return false;
    setBusy(true);
    try {
      const response = await apiFetch("/api/user/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, message, parentId }),
      });
      if (!response.ok) {
        toast.error(await apiError(response, "Couldn’t post your comment."));
        return false;
      }
      const item: Comment = await response.json();
      const next = parentId
        ? updateThread(comments, parentId, item)
        : [item, ...comments];
      setData(next);
      onCountChange(countComments(next));
      if (parentId) setReplyingTo(null);
      return true;
    } catch {
      toast.error("Couldn’t post your comment. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function deleteComment() {
    if (!deleting || !comments || busy) return;
    setBusy(true);
    try {
      const response = await apiFetch(
        `/api/user/comments?commentId=${deleting.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        toast.error(await apiError(response, "Couldn’t delete this comment."));
        return;
      }
      const next = updateThread(comments, deleting.id);
      setData(next);
      onCountChange(countComments(next));
      setDeleting(null);
      toast.success("Comment deleted.");
    } catch {
      toast.error("Couldn’t delete this comment. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function thread(item: Comment, depth = 0): React.ReactNode {
    const { user_details: author, parent_user: parent } = item;
    return (
      <li key={item.id} className="mt-4 min-w-0 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/profile/${author.id}`}
            className="flex min-w-0 items-center gap-2 text-sm font-bold hover:text-brand"
          >
            <Image
              alt=""
              width={32}
              height={32}
              unoptimized
              className="h-8 w-8 shrink-0 rounded-full object-cover"
              src={cldImage(author.profile_picture, 64)}
            />
            {author.first_name} {author.last_name}
          </Link>
          <time className="text-xs text-muted" dateTime={item.datePosted}>
            {new Date(item.datePosted).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </time>
        </div>
        <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">
          {depth > 1 && parent && (
            <span className="font-bold text-brand">@{parent.first_name} </span>
          )}
          {item.message}
        </p>
        <div className="flex items-center gap-5 text-sm font-semibold">
          <button
            type="button"
            className="flex items-center gap-1.5 py-2 text-brand hover:underline"
            aria-expanded={replyingTo === item.id}
            disabled={busy}
            onClick={() =>
              setReplyingTo(replyingTo === item.id ? null : item.id)
            }
          >
            <FiCornerDownRight aria-hidden />
            Reply
          </button>
          {(user?.id === author.id || user?.id === authorId) && (
            <button
              type="button"
              className="py-2 text-berry hover:underline"
                aria-label={`Delete comment by ${author.first_name} ${author.last_name}`}
              disabled={busy}
              onClick={() => setDeleting(item)}
            >
              Delete
            </button>
          )}
        </div>
        {replyingTo === item.id && (
          <Composer
            parent={item}
            busy={busy}
            onSubmit={addComment}
            onCancel={() => setReplyingTo(null)}
          />
        )}
        {item.replies.length > 0 && (
          <ul
            className={
              depth === 0
                ? "ml-3 border-l-2 border-[var(--line)] pl-4 sm:ml-5 sm:pl-5"
                : ""
            }
          >
            {item.replies.map((reply) => thread(reply, depth + 1))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <section
      id="comments"
      ref={section}
      className="hb-card p-4 sm:p-6"
      aria-labelledby="comment-heading"
    >
      <h2 id="comment-heading" className="mb-4 text-xl">
        Comments
      </h2>
      {error ? (
        <div role="alert" className="space-y-3">
          <p>Couldn’t load comments.</p>
          <button className="hb-secondary" onClick={retry}>
            Try again
          </button>
        </div>
      ) : !comments ? (
        <p role="status">Loading comments…</p>
      ) : (
        <>
          <Composer busy={busy} onSubmit={addComment} />
          {comments.length > 0 && (
            <ul className="mt-5 border-t border-[var(--line)]">
              {comments.map((item) => thread(item))}
            </ul>
          )}
        </>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete comment?"
          confirm="Delete comment"
          busy={busy}
          message="This will permanently delete the comment and any replies."
          onClose={() => setDeleting(null)}
          onConfirm={deleteComment}
        />
      )}
    </section>
  );
}
