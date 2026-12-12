"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useUserContext } from "@/context/AuthContext";
import { FamilyProvider } from "@/context/FamilyContext";
import { NotificationProvider } from "@/context/NotificationContext";
import PageSkeleton from "@/components/PageSkeleton";
import NavBar, { PublicHeader } from "./navbar";
import LeftSidebar from "./left-sidebar";
import RightSidebar from "./right-sidebar";
import BottomNav from "./bottom-nav";

export default function MainContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading, unavailable, refreshUser } = useUserContext();
  const path = usePathname().replace(/\/$/, "") || "/";
  const router = useRouter();
  const welcome = ["/", "/home", "/auth/sign-in", "/auth/sign-up"].includes(
    path,
  );
  const auth = path.startsWith("/auth/");
  const privateRoute =
    /^\/(families|profile|timeline|categories|search|create-post|notifications|posts|settings|collection)(\/|$)/.test(
      path,
    );

  useEffect(() => {
    if (isLoading || unavailable) return;
    if (user && welcome) router.replace("/timeline");
    if (!user && privateRoute)
      router.replace(
        "/auth/sign-in?next=" +
          encodeURIComponent(path + window.location.search),
      );
  }, [user, welcome, privateRoute, isLoading, path, router, unavailable]);

  if (unavailable && privateRoute) {
    return (
      <div
        className="mx-auto mt-24 max-w-sm space-y-4 p-6 text-center"
        role="alert"
      >
        <p>HeartBox can’t reach the server right now.</p>
        <button className="hb-button" onClick={refreshUser}>
          Try again
        </button>
      </div>
    );
  }
  if ((privateRoute && !user) || (user && welcome)) {
    return (
      <div
        role="status"
        className="grid min-h-[65dvh] place-items-center text-muted"
      >
        Opening HeartBox…
      </div>
    );
  }
  if (!user || auth)
    return (
      <>
        <PublicHeader />
        <main id="main">{children}</main>
      </>
    );
  return (
    <FamilyProvider key={user.id}>
      <NotificationProvider>
        <NavBar />
        <div className="mx-auto grid max-w-[1312px] grid-cols-[minmax(0,720px)] justify-center gap-6 px-4 pb-28 pt-6 sm:px-6 lg:grid-cols-[200px_minmax(0,720px)_210px] lg:pb-16 xl:grid-cols-[218px_minmax(0,720px)_246px] xl:gap-9">
          <LeftSidebar />
          <main id="main" className="min-w-0">
            <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
          </main>
          <RightSidebar />
        </div>
        <BottomNav />
      </NotificationProvider>
    </FamilyProvider>
  );
}
