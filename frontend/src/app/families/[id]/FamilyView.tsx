"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { FiArrowLeft, FiCopy } from "react-icons/fi";
import toast from "react-hot-toast";
import { useFamilies } from "@/context/FamilyContext";
import type { Family } from "@/app/types";

export default function FamilyView({
  id,
  children,
}: {
  id: string;
  children: (family: Family) => ReactNode;
}) {
  const { families, loading, error, refreshFamilies } = useFamilies();
  // Check membership and the current invite code on every visit, including back navigation.
  useEffect(() => {
    void refreshFamilies();
  }, [id, refreshFamilies]);
  if (loading)
    return (
      <p role="status" className="text-muted">
        Loading HeartBox…
      </p>
    );
  const family = families.find((item) => String(item.id) === id);
  if (!family || error)
    return (
      <div className="hb-card space-y-4 p-6 text-center">
        <h1 className="text-2xl">HeartBox unavailable</h1>
        <p className="text-muted">
          {error || "This HeartBox doesn’t exist or you’re no longer a member."}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link className="hb-button" href="/families">
            View HeartBoxes
          </Link>
          <button className="hb-secondary" onClick={refreshFamilies}>
            Try again
          </button>
        </div>
      </div>
    );
  return children(family);
}

export function BackLink({ family }: { family?: Family }) {
  return (
    <Link
      href={family ? `/families/${family.id}` : "/families"}
      className="inline-flex max-w-full items-center gap-2 text-sm font-bold text-brand hover:underline"
    >
      <FiArrowLeft aria-hidden className="shrink-0" />
      <span className="truncate">{family?.family_name ?? "HeartBoxes"}</span>
    </Link>
  );
}

export function InviteCode({ family }: { family: Family }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(family.invite_code);
      toast.success("Invite code copied.");
    } catch {
      toast.error("Select the invite code to copy it manually.");
    }
  }
  return (
    <div className="inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[var(--sky)] px-3 py-1.5">
      <span className="text-sm font-semibold text-muted">Invite code</span>
      <span className="select-all break-all font-mono font-bold tracking-widest">
        {family.invite_code}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label="Copy invite code"
        className="flex items-center gap-1.5 py-1 text-sm font-bold text-brand hover:underline"
      >
        <FiCopy aria-hidden />
        Copy
      </button>
    </div>
  );
}
