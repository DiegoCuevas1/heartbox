"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { FiArrowLeft, FiEdit2, FiTrash2 } from "react-icons/fi";
import type { Post } from "@/app/types/post";
import RelicFields from "@/app/create-post/RelicFields";
import CommentSection from "@/components/CommentSection";
import PostCard from "@/components/postCard";
import Dialog from "@/components/modals/Dialog";
import ConfirmDialog from "@/components/modals/ConfirmDialog";
import { useUserContext } from "@/context/AuthContext";
import { useApiData } from "@/hooks/useApiData";
import { apiError, apiFetch } from "@/utils/api";

export default function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <Detail key={id} id={id} />;
}

function Detail({ id }: { id: string }) {
  const { user } = useUserContext();
  const router = useRouter();
  const {
    data: post,
    setData,
    error,
    retry,
  } = useApiData<Post>(`/api/user/posts?postId=${encodeURIComponent(id)}`);
  const [action, setAction] = useState<"edit" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);

  async function deleteRelic() {
    if (!post || busy) return;
    setBusy(true);
    try {
      const response = await apiFetch(`/api/user/posts/${post.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        toast.success("Relic deleted.");
        router.replace(`/families/${post.family_details.id}`);
        return;
      }
      toast.error(await apiError(response, "Couldn’t delete this relic."));
    } catch {
      toast.error("Couldn’t delete this relic. Try again.");
    }
    setBusy(false);
    setAction(null);
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!post || busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const response = await apiFetch(`/api/user/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      if (!response.ok) {
        toast.error(await apiError(response, "Couldn’t save your edits."));
        return;
      }
      setData(await response.json());
      setAction(null);
      toast.success("Relic updated.");
    } catch {
      toast.error("Couldn’t save your edits. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <div role="alert" className="hb-card space-y-4 p-8 text-center">
        <h1 className="text-xl">This relic is unavailable</h1>
        <p className="text-muted">
          It may have been deleted, or you may need to join its HeartBox.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link className="hb-secondary" href="/timeline">
            Back to timeline
          </Link>
          <button className="hb-button" onClick={retry}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (!post)
    return (
      <p role="status" className="text-muted">
        Loading relic…
      </p>
    );
  const isAuthor = user?.id === post.user_details.id;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold">
        <Link
          href="/timeline"
          className="mr-auto flex items-center gap-2 py-2 text-brand hover:underline"
        >
          <FiArrowLeft /> Timeline
        </Link>
        {isAuthor && (
          <button
            className="flex items-center gap-2 py-2 text-brand hover:underline"
            onClick={() => setAction("edit")}
          >
            <FiEdit2 /> Edit
          </button>
        )}
        {(isAuthor || post.family_details.is_creator) && (
          <button
            className="flex items-center gap-2 py-2 text-berry hover:underline"
            aria-label="Delete relic"
            onClick={() => setAction("delete")}
          >
            <FiTrash2 /> Delete
          </button>
        )}
      </div>
      <PostCard post={post} detail />
      <CommentSection
        postId={post.id}
        authorId={post.user_details.id}
        onCountChange={(comments_count) => setData({ ...post, comments_count })}
      />
      {action === "delete" && (
        <ConfirmDialog
          title="Delete relic?"
          message={`“${post.title}” and all of its comments will be permanently deleted for everyone in this HeartBox.`}
          confirm="Delete relic"
          busy={busy}
          onClose={() => setAction(null)}
          onConfirm={deleteRelic}
        />
      )}
      {action === "edit" && (
        <Dialog title="Edit relic" busy={busy} onClose={() => setAction(null)}>
          <form onSubmit={saveEdit}>
            <fieldset className="min-w-0 space-y-4" disabled={busy}>
              <RelicFields post={post} />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className="hb-secondary"
                  onClick={() => setAction(null)}
                >
                  Cancel
                </button>
                <button className="hb-button">
                  {busy ? "Saving…" : "Save changes"}
                </button>
              </div>
            </fieldset>
          </form>
        </Dialog>
      )}
    </div>
  );
}
