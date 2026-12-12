"use client";

import Link from "next/link";
import { FiPlus } from "react-icons/fi";
import { FamilyPhoto } from "@/app/families/card";
import { ListSkeleton } from "@/components/PageSkeleton";
import { useFamilies } from "@/context/FamilyContext";

export default function RightSidebar() {
  const { families, loading, error, refreshFamilies } = useFamilies();
  return (
    <aside className="hb-aside">
      <div className="hb-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <Link
            href="/families"
            className="text-lg font-extrabold tracking-tight hover:text-brand"
          >
            HeartBoxes
          </Link>
          <Link
            href="/families/add-family"
            className="rounded-full bg-[var(--sky)] p-1.5 text-brand hover:bg-[var(--tint)]"
            aria-label="Create or join a HeartBox"
          >
            <FiPlus size={18} />
          </Link>
        </div>
        {loading ? (
          <ListSkeleton />
        ) : error ? (
          <button className="text-sm text-brand" onClick={refreshFamilies}>
            Try again
          </button>
        ) : (
          <ul>
            {families.map((f) => (
              <li key={f.id}>
                <Link
                  href={"/families/" + f.id}
                  className="flex items-center gap-3 py-2 text-sm font-bold hover:text-brand"
                >
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full [&>span]:text-lg">
                    <FamilyPhoto family={f} />
                  </div>
                  <span className="line-clamp-2 break-words">
                    {f.family_name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/families/add-family?mode=join"
          className="mt-2 block border-t border-[var(--line)] pt-4 text-sm font-bold text-brand hover:underline"
        >
          Join with a code
        </Link>
      </div>
    </aside>
  );
}
