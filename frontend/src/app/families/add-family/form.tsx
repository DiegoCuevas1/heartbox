"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useFamilies } from "@/context/FamilyContext";
import { apiError, apiFetch } from "@/utils/api";
import FamilyFields from "../FamilyFields";
import { photoFormData } from "../PhotoField";

export default function Form({ initialJoin }: { initialJoin: boolean }) {
  const [join, setJoin] = useState(initialJoin);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { refreshFamilies } = useFamilies();
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    try {
      const body = join
        ? new FormData(form)
        : await photoFormData(form, "family_picture");
      if (join)
        body.set(
          "inviteCode",
          String(body.get("inviteCode")).replace(/\s+/g, ""),
        );
      const response = await apiFetch(
        join ? "/api/user/families/join-family" : "/api/user/families",
        {
          method: "POST",
          body,
        },
      );
      if (!response.ok) {
        setError(await apiError(response));
        setBusy(false);
        return;
      }
      const id = response.headers.get("X-Family-Id");
      toast.success(join ? "You joined the HeartBox." : "HeartBox created.");
      await refreshFamilies();
      router.replace(id ? `/families/${id}` : "/families");
    } catch {
      setError("Couldn’t reach HeartBox. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <div className="hb-card space-y-6 p-5 sm:p-7">
      <div className="grid grid-cols-2 rounded-xl bg-[var(--tint)] p-1">
        {["Create", "Join"].map((label, index) => (
          <button
            type="button"
            key={label}
            disabled={busy}
            aria-pressed={join === !!index}
            onClick={() => {
              setJoin(!!index);
              setError("");
            }}
            className="rounded-lg px-3 py-2 font-bold text-muted aria-pressed:bg-white aria-pressed:text-brand aria-pressed:shadow-sm"
          >
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-5">
        <fieldset
          hidden={join}
          disabled={join || busy}
          className="min-w-0 space-y-5"
        >
          <FamilyFields />
          <p className="text-sm text-muted">
            Only members can see your relics. You’ll get a code to invite family
            and friends.
          </p>
        </fieldset>
        <fieldset
          hidden={!join}
          disabled={!join || busy}
          className="min-w-0 space-y-3"
        >
          <label className="hb-label">
            Invite code
            <input
              name="inviteCode"
              required
              className="hb-input font-mono uppercase tracking-widest"
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={50}
              placeholder="ABCDEFGH"
            />
          </label>
          <p className="text-sm text-muted">
            Ask a member for the code shown on their HeartBox page.
          </p>
        </fieldset>
        {error && (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        )}
        <button type="submit" className="hb-button w-full" disabled={busy}>
          {busy ? "Please wait…" : join ? "Join HeartBox" : "Create HeartBox"}
        </button>
      </form>
    </div>
  );
}
