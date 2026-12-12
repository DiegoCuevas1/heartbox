"use client";

import Link from "next/link";
import { FiPlus, FiUsers } from "react-icons/fi";
import { CardSkeleton } from "@/components/PageSkeleton";
import { useFamilies } from "@/context/FamilyContext";
import Card from "./card";

export default function Families() {
  const { families, loading, error, refreshFamilies } = useFamilies();
  const actions = (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Link href="/families/add-family?mode=join" className="hb-secondary">
        Join with code
      </Link>
      <Link href="/families/add-family" className="hb-button">
        <FiPlus aria-hidden />
        Create a HeartBox
      </Link>
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="hb-title">HeartBoxes</h1>
        {families.length > 0 && actions}
      </div>
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : error ? (
        <div role="alert" className="hb-card space-y-3 p-6">
          <p>{error}</p>
          <button className="hb-secondary" onClick={refreshFamilies}>
            Try again
          </button>
        </div>
      ) : families.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {families.map((family) => (
            <Card key={family.id} family={family} />
          ))}
        </div>
      ) : (
        <section className="hb-card p-6 text-center sm:py-12">
          <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-sky-50 text-brand">
            <FiUsers size={24} />
          </span>
          <h2 className="font-bold text-2xl">Start your first HeartBox</h2>
          <p className="mx-auto mb-6 mt-2 max-w-sm text-muted">
            Create a private space to share memories, or join one with a code
            from your family.
          </p>
          {actions}
        </section>
      )}
    </div>
  );
}
