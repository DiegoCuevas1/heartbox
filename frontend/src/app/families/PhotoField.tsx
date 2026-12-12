"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FiCamera } from "react-icons/fi";
import { cldImage } from "@/utils/media";
import { compressImage } from "@/utils/compressImage";

type PhotoKey = "profile_picture" | "family_picture";
const defaults = {
  profile_picture: "profile_pictures/default_prof",
  family_picture: "family_pictures/families",
};

export async function photoFormData(form: HTMLFormElement, key: PhotoKey) {
  const data = new FormData(form);
  const file = data.get(key);
  if (file instanceof File && file.size)
    data.set(key, await compressImage(file));
  else data.delete(key);
  return data;
}

export default function PhotoField({
  name,
  current,
}: {
  name: PhotoKey;
  current?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState("");
  const hasPhoto = current && current !== defaults[name];
  const src = preview || (!remove && hasPhoto ? cldImage(current, 180) : "");
  const label = name === "profile_picture" ? "Profile photo" : "HeartBox photo";

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  return (
    <div className="flex min-w-0 items-center gap-4">
      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-sky-50 text-brand">
        {src ? (
          <Image
            unoptimized
            src={src}
            height={64}
            width={64}
            alt={label}
            className="h-full w-full object-cover"
          />
        ) : (
          <FiCamera size={24} />
        )}
      </div>
      <div>
        <input
          hidden
          type="file"
          name={name}
          aria-label={label}
          accept="image/jpeg,image/png,image/webp,image/gif"
          ref={input}
          onChange={(event) => {
            const file = event.target.files?.[0];
            setPreview("");
            setError("");
            if (!file) return;
            if (
              !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
                file.type,
              ) ||
              file.size > 10 * 1024 * 1024 ||
              !file.size
            ) {
              setError("Choose a JPG, PNG, WebP or GIF up to 10 MB.");
              event.target.value = "";
              return;
            }
            setRemove(false);
            setPreview(URL.createObjectURL(file));
          }}
        />
        {remove && <input type="hidden" name="remove_picture" value="true" />}
        <div className="flex flex-wrap gap-x-4 text-sm font-semibold">
          <button
            type="button"
            className="py-1 text-brand hover:underline"
            onClick={() => input.current?.click()}
          >
            {src ? "Change photo" : "Add photo"}
          </button>
          {(src || remove) && (
            <button
              type="button"
              className="py-1 text-muted hover:underline"
              onClick={() => {
                if (input.current) input.current.value = "";
                if (preview) setPreview("");
                else setRemove(!remove);
              }}
            >
              {remove ? "Undo" : preview && hasPhoto ? "Revert" : "Remove"}
            </button>
          )}
        </div>
        {error ? (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        ) : (
          <p className="text-xs text-muted">
            JPG, PNG, WebP or GIF up to 10 MB
          </p>
        )}
      </div>
    </div>
  );
}
