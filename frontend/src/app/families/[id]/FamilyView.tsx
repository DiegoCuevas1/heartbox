"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { FiArrowLeft, FiCopy, FiLock } from "react-icons/fi";
import toast from "react-hot-toast";
import PageSkeleton from "@/components/PageSkeleton";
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
  if (loading) return <PageSkeleton />;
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
  const {
    invite_code: code,
    invites_remaining: remaining,
    invite_limit: limit,
  } = family;
  if (!remaining || !code) {
    return (
      <div
        role="status"
        className="flex w-full items-start gap-3 rounded-xl bg-[var(--sky)] p-3 text-sm"
      >
        <FiLock aria-hidden className="mt-0.5 shrink-0 text-brand" size={18} />
        <div>
          <p className="font-bold">No invites left</p>
          <p className="mt-0.5 text-muted">
            This HeartBox has used all {limit} beta invites.
          </p>
        </div>
      </div>
    );
  }

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Invite code copied.");
    } catch {
      toast.error("Select the invite code to copy it manually.");
    }
  }
  return (
    <div className="flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[var(--sky)] px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-3">
        <span className="text-sm font-semibold text-muted">Invite code</span>
        <span className="select-all break-all font-mono font-bold tracking-widest">
          {code}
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
      <span
        role="status"
        className="rounded-full bg-[var(--tint)] px-2.5 py-1 text-xs font-bold text-brand"
      >
        {remaining} of {limit} invites left
      </span>
    </div>
  );
}
