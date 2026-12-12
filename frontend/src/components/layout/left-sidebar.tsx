"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FiBell,
  FiBox,
  FiGrid,
  FiHelpCircle,
  FiHome,
  FiInfo,
  FiMoon,
  FiSettings,
  FiUser,
} from "react-icons/fi";
import { useSyncExternalStore } from "react";
import { useUserContext } from "@/context/AuthContext";
import LogoutButton from "../logoutbtn";

function watchTheme(update: () => void) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(
    watchTheme,
    () => document.documentElement.dataset.theme === "dark",
    () => false,
  );
  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("hb-theme", next);
    } catch {
      /* Per-tab mode if storage is disabled. */
    }
  }
  return (
    <button
      className="hb-nav"
      role="switch"
      aria-checked={dark}
      onClick={toggle}
    >
      <FiMoon />
      Dark mode
      <span
        aria-hidden
        className={
          "ml-auto rounded-full p-[3px] w-9 " +
          (dark ? "bg-brand" : "bg-slate-300")
        }
      >
        <span
          className={
            "block h-3.5 w-3.5 rounded-full bg-white transition-transform " +
            (dark ? "translate-x-4" : "")
          }
        />
      </span>
    </button>
  );
}

export function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useUserContext();
  const path = usePathname();
  const links = [
    { name: "Timeline", href: "/timeline", icon: FiHome },
    { name: "My HeartBox", href: "/collection", icon: FiGrid },
    { name: "HeartBoxes", href: "/families", icon: FiBox },
    { name: "Notifications", href: "/notifications", icon: FiBell },
    { name: "Profile", href: "/profile/" + user?.id, icon: FiUser },
    { name: "Settings", href: "/settings", icon: FiSettings },
    { name: "FAQ", href: "/faq", icon: FiHelpCircle },
    { name: "About us", href: "/about", icon: FiInfo },
  ];
  return (
    <nav aria-label="Main" className="space-y-0.5">
      {links.map(({ name, href, icon: Icon }) => (
        <Link
          key={href}
          onClick={onNavigate}
          href={href}
          aria-current={
            path === href || path.startsWith(href + "/") ? "page" : undefined
          }
          className={"hb-nav " + (name === "Settings" ? "!mt-5" : "")}
        >
          <Icon />
          {name}
        </Link>
      ))}
      <div className="!mt-4 border-t border-[var(--line)] pt-3">
        <ThemeToggle />
        <LogoutButton />
      </div>
    </nav>
  );
}

export default function LeftSidebar() {
  return (
    <aside className="hb-aside">
      <Navigation />
    </aside>
  );
}
