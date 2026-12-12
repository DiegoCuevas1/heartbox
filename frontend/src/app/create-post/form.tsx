"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { FiImage, FiLock, FiX } from "react-icons/fi";
import PageSkeleton from "@/components/PageSkeleton";
import { useFamilies } from "@/context/FamilyContext";
import { apiError, apiFetch } from "@/utils/api";
import { compressImage } from "@/utils/compressImage";
import RelicFields from "./RelicFields";

const TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "video/webm",
];
type Attachment = { file: File; src: string; type: "IMAGE" | "VIDEO" };

export default function CreateRelic() {
  const { families, loading, error, refreshFamilies } = useFamilies();
  const router = useRouter();
  const params = useSearchParams();
  const requestedFamily = params.get("familyId");
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(
    () => () => {
      if (attachment) URL.revokeObjectURL(attachment.src);
    },
    [attachment],
  );

  async function selectFile(original?: File) {
    if (!original || preparing || saving) return;
    if (!TYPES.includes(original.type)) {
      toast.error("Choose a JPEG, PNG, WebP, GIF, MP4, MOV or WebM file.");
      return;
    }
    const isPhoto = original.type.startsWith("image/");
    setPreparing(true);
    try {
      const file = isPhoto ? await compressImage(original) : original;
      const limit = isPhoto ? 10 : 50;
      if (!file.size || file.size > limit * 1024 * 1024) {
        toast.error(
          file.size
            ? `Choose a file up to ${limit} MB.`
            : "That file is empty.",
        );
        return;
      }
      setAttachment({
        file,
        src: URL.createObjectURL(file),
        type: isPhoto ? "IMAGE" : "VIDEO",
      });
    } catch {
      toast.error("Couldn’t open that file. Please choose another.");
    } finally {
      setPreparing(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || preparing) return;
    const body = new FormData(event.currentTarget);
    if (attachment) {
      body.append("media", attachment.file);
      body.append("media_type", attachment.type);
    }
    setSaving(true);
    try {
      const response = await apiFetch("/api/user/posts", {
        method: "POST",
        body,
      });
      if (response.ok) {
        toast.success("Relic added to your HeartBox.");
        router.replace(`/families/${body.get("familyId")}`);
        return;
      }
      toast.error(await apiError(response, "Couldn’t add this relic."));
    } catch {
      toast.error(
        "Couldn’t reach HeartBox. Check your connection and try again.",
      );
    }
    setSaving(false);
  }

  if (loading) return <PageSkeleton />;
  if (error && !families.length) {
    return (
      <div role="alert" className="hb-card space-y-4 p-6">
        <p>{error}</p>
        <button className="hb-secondary" onClick={refreshFamilies}>
          Try again
        </button>
      </div>
    );
  }
  if (!families.length) {
    return (
      <div className="hb-card space-y-5 p-8 text-center">
        <h2 className="text-xl">Choose who to share with first</h2>
        <p className="text-muted">
          Every relic belongs to a private HeartBox. Create one or join your
          family with an invite code.
        </p>
        <Link className="hb-button" href="/families/add-family">
          Create or join a HeartBox
        </Link>
      </div>
    );
  }

  const defaultId =
    requestedFamily ?? (families.length === 1 ? families[0].id : "");
  const cancelUrl = families.some(
    (family) => String(family.id) === requestedFamily,
  )
    ? `/families/${requestedFamily}`
    : "/timeline";
  return (
    <form onSubmit={submit} className="hb-card p-5 sm:p-7">
      <fieldset disabled={saving} className="min-w-0 space-y-5">
        <div>
          <label className="hb-label">
            HeartBox
            <select
              required
              name="familyId"
              className="hb-input"
              defaultValue={defaultId}
            >
              <option value="">Choose a HeartBox</option>
              {families.map(({ id, family_name }) => (
                <option key={id} value={id}>
                  {family_name}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <FiLock size={14} aria-hidden className="shrink-0" />
            Only members of this HeartBox can see your relic.
          </p>
        </div>
        <RelicFields category={params.get("category") ?? undefined} />
        {attachment ? (
          <div className="space-y-2 rounded-xl bg-main p-3">
            {attachment.type === "IMAGE" ? (
              <Image
                unoptimized
                src={attachment.src}
                alt="Photo preview"
                width={640}
                height={400}
                className="max-h-72 w-full rounded-lg object-contain"
              />
            ) : (
              <video
                src={attachment.src}
                controls
                playsInline
                aria-label="Video preview"
                className="max-h-72 w-full rounded-lg bg-black"
              />
            )}
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-muted">
                {attachment.file.name}
              </span>
              <button
                type="button"
                className="flex items-center gap-1 py-2 font-bold text-berry"
                onClick={() => setAttachment(null)}
              >
                <FiX aria-hidden /> Remove
              </button>
            </div>
          </div>
        ) : (
          <label
            className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-5 text-center text-sm focus-within:border-brand hover:border-brand ${dragging ? "border-brand bg-[var(--tint)]" : "border-[var(--line)] bg-[var(--sky)]"}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (event.dataTransfer.files.length > 1)
                toast.error("Choose one photo or video per relic.");
              else void selectFile(event.dataTransfer.files[0]);
            }}
          >
            <FiImage className="text-brand" size={24} aria-hidden />
            <span className="font-bold text-brand">
              {preparing ? "Preparing attachment…" : "Add a photo or video"}
            </span>
            <span className="text-muted">
              Optional · Photos up to 10 MB · Videos up to 50 MB
            </span>
            <input
              type="file"
              className="sr-only"
              disabled={preparing}
              accept={TYPES.join(",")}
              onChange={(event) => {
                void selectFile(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
          </label>
        )}
        <div className="flex justify-end gap-3">
          {!saving && (
            <Link className="hb-secondary" href={cancelUrl}>
              Cancel
            </Link>
          )}
          <button
            type="submit"
            disabled={preparing || saving}
            className="hb-button"
          >
            {saving ? "Adding relic…" : "Add a relic"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
