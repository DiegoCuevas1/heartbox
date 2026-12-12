"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiBell, FiMenu, FiPlus, FiSearch } from "react-icons/fi";
import { useState } from "react";
import { useNotifications } from "@/context/NotificationContext";
import { useUserContext } from "@/context/AuthContext";
import { cldImage } from "@/utils/media";
import Dialog from "../modals/Dialog";
import { Navigation } from "./left-sidebar";

function Logo({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 text-[1.45rem] font-extrabold tracking-[-.055em] sm:text-[1.65rem]"
    >
      <Image
        src="/images/icon-blue.png"
        alt=""
        width={43}
        height={43}
        className="h-auto w-9 sm:w-11"
        priority
      />
      HeartBox
    </Link>
  );
}

export function PublicHeader() {
  const path = usePathname();
  const signUp = path === "/auth/sign-up";
  return (
    <header className="border-b border-[var(--line)] bg-white">
      <div className="mx-auto flex h-[74px] max-w-[1250px] items-center justify-between px-5 sm:h-[86px] sm:px-10">
        <Logo href="/home" />
        <nav
          aria-label="Main"
          className="flex items-center gap-5 text-sm font-bold sm:gap-9 sm:text-[15px]"
        >
          <Link href="/about" className="hidden hover:text-brand sm:block">
            About
          </Link>
          <Link href="/faq" className="hover:text-brand">
            FAQ
          </Link>
          <Link
            href={
              signUp || !path.startsWith("/auth/")
                ? "/auth/sign-in"
                : "/auth/sign-up"
            }
            className="rounded-full border border-brand px-4 py-2.5 text-brand hover:bg-[var(--tint)] sm:px-6"
          >
            {signUp || !path.startsWith("/auth/") ? "Sign in" : "Sign up"}
          </Link>
        </nav>
      </div>
    </header>
  );
}

function MobileMenu() {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button
        className="hb-icon"
        aria-label="Open menu"
        onClick={() => setOpen(true)}
      >
        <FiMenu />
      </button>
      {open && (
        <Dialog title="Menu" onClose={() => setOpen(false)}>
          <Navigation onNavigate={() => setOpen(false)} />
        </Dialog>
      )}
    </div>
  );
}

export default function NavBar() {
  const path = usePathname();
  const { user } = useUserContext();
  const { unreadCount } = useNotifications();
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-white">
      <div className="mx-auto flex h-[70px] max-w-[1312px] items-center justify-between gap-4 pl-1 pr-3 sm:px-6">
        <div className="flex items-center gap-1">
          <MobileMenu key={path} />
          <Logo href="/timeline" />
        </div>
        {path !== "/search" && (
          <form
            role="search"
            action="/search"
            className="hidden w-2/5 max-w-[455px] items-center gap-2.5 rounded-full border border-[var(--line)] bg-main px-4 py-2.5 focus-within:border-brand md:flex"
          >
            <button type="submit" aria-label="Search" className="text-muted">
              <FiSearch size={18} />
            </button>
            <input
              type="search"
              name="q"
              aria-label="Search HeartBox"
              placeholder="Search relics, HeartBoxes and people"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
              minLength={2}
              required
            />
          </form>
        )}
        <div className="flex items-center gap-0.5 sm:gap-3">
          {path !== "/create-post" &&
            !path.startsWith("/categories/") &&
            !/^\/families\/\d+$/.test(path) && (
              <Link
                href="/create-post"
                className="hb-button mr-2 hidden lg:inline-flex"
              >
                <FiPlus size={18} /> Add a relic
              </Link>
            )}
          <Link
            className="hb-icon md:hidden"
            href="/search"
            aria-label="Search"
          >
            <FiSearch />
          </Link>
          <Link
            className="hb-icon"
            href="/notifications"
            aria-label={"Notifications, " + unreadCount + " unread"}
          >
            <FiBell />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 top-0 rounded-full bg-[#c43760] px-1.5 text-[11px] font-bold leading-[18px] text-white">
                {Math.min(99, unreadCount)}
              </span>
            )}
          </Link>
          <Link
            className="hidden sm:block"
            href={"/profile/" + user?.id}
            aria-label="My profile"
          >
            <Image
              src={cldImage(user?.profile_picture, 96)}
              alt=""
              width={40}
              height={40}
              unoptimized
              className="h-10 w-10 rounded-full object-cover"
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
