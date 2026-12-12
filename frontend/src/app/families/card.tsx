import Image from "next/image";
import Link from "next/link";
import { FiChevronRight, FiUsers } from "react-icons/fi";
import { cldImage } from "@/utils/media";
import type { Family } from "../types";

const covers = [
  "bg-[#e3eff9] text-[#245ba0]",
  "bg-[#f9e5e8] text-[#9f4058]",
  "bg-[#e2f1ea] text-[#346258]",
  "bg-[#fff0d4] text-[#805b29]",
];

export function FamilyPhoto({ family }: { family: Family }) {
  const src = family.family_picture;
  if (src && src !== "family_pictures/families") {
    return (
      <Image
        unoptimized
        width={96}
        height={96}
        alt=""
        src={cldImage(src, 240)}
        className="h-full w-full rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`grid h-full w-full place-items-center rounded-full font-bold text-3xl ${covers[(family.id - 1) % covers.length]}`}
    >
      {Array.from(family.family_name)[0]?.toUpperCase()}
    </span>
  );
}

export function memberCount(family: Family) {
  const count = family.member_count ?? family.members.length + 1;
  return `${count} ${count === 1 ? "member" : "members"}`;
}

export default function Card({ family }: { family: Family }) {
  return (
    <Link
      href={`/families/${family.id}`}
      className="hb-card group flex min-w-0 items-center gap-4 p-4 transition-colors hover:border-brand sm:p-5"
    >
      <div className="h-16 w-16 shrink-0">
        <FamilyPhoto family={family} />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="line-clamp-2 break-words font-bold text-xl group-hover:text-brand">
          {family.family_name}
        </h2>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
          <FiUsers aria-hidden />
          {memberCount(family)}
        </p>
      </div>
      <FiChevronRight
        className="shrink-0 text-muted group-hover:text-brand"
        aria-hidden
      />
    </Link>
  );
}
