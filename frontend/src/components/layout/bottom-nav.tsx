"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiBox, FiGrid, FiHome, FiPlus, FiUser } from "react-icons/fi";
import { useUserContext } from "@/context/AuthContext";

export default function BottomNav() {
  const { user } = useUserContext();
  const path = usePathname();
  const links = [
    { label: "Timeline", icon: FiHome, href: "/timeline" },
    { label: "HeartBoxes", icon: FiBox, href: "/families" },
    { label: "Add a relic", icon: FiPlus, href: "/create-post" },
    { label: "My box", icon: FiGrid, href: "/collection" },
    { label: "Profile", icon: FiUser, href: "/profile/" + user?.id },
  ];
  return (
    <nav
      aria-label="Quick links"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-[var(--line)] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {links.map(({ label, icon: Icon, href }) => (
        <Link
          key={href}
          href={href}
          aria-current={href === path ? "page" : undefined}
          className="flex h-[68px] flex-1 flex-col items-center justify-center gap-1 text-[10px] font-bold text-muted aria-[current=page]:text-brand"
        >
          {href === "/create-post" ? (
            <span className="rounded-full bg-[var(--action)] p-3 text-white">
              <Icon size={22} />
              <span className="sr-only">{label}</span>
            </span>
          ) : (
            <>
              <Icon size={21} />
              {label}
            </>
          )}
        </Link>
      ))}
    </nav>
  );
}
