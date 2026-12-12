import Image from "next/image";
import Link from "next/link";
import type { Family, User } from "@/app/types";
import { useUserContext } from "@/context/AuthContext";
import { cldImage } from "@/utils/media";

export default function MemberList({
  family,
  onRemove,
}: {
  family: Family;
  onRemove?: (user: User) => void;
}) {
  const { user } = useUserContext();
  if (!user) return null;
  return (
    <ul className="divide-y divide-slate-100">
      {[user, ...family.members].map((member) => (
        <li
          key={member.id}
          className="flex items-center justify-between gap-2 py-3"
        >
          <Link
            href={`/profile/${member.id}`}
            className="flex min-w-0 items-center gap-3 hover:text-brand"
          >
            <Image
              unoptimized
              width={44}
              height={44}
              alt=""
              src={cldImage(member.profile_picture, 100)}
              className="h-11 w-11 shrink-0 rounded-full bg-sky-50 object-cover"
            />
            <div className="min-w-0 break-words font-semibold">
              {member.first_name} {member.last_name}
              {member.id === user.id && (
                <span className="ml-1.5 text-sm text-muted">
                  {family.is_creator ? "(you, manager)" : "(you)"}
                </span>
              )}
            </div>
          </Link>
          {onRemove && family.is_creator && member.id !== user.id && (
            <button
              type="button"
              className="py-2 text-sm font-bold text-rose-700 hover:underline"
              onClick={() => onRemove(member)}
            >
              Remove
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
