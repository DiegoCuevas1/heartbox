"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { apiFetch } from "@/utils/api";
import type { User } from "@/app/types/user";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  providers: string[];
  unavailable: boolean;
  refreshUser: () => Promise<void>;
}

const UserContext = createContext<AuthContextType | null>(null);

export function useUserContext() {
  const context = useContext(UserContext);
  if (!context) throw new Error("UserContextProvider is missing");
  return context;
}

export function UserContextProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [providers, setProviders] = useState<string[]>([]);
  const [isLoading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const revision = useRef(0);

  const refreshUser = useCallback(async () => {
    const id = ++revision.current;
    try {
      const response = await apiFetch("/api/user/check-login", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error();
      const payload = await response.json();
      if (id !== revision.current) return;
      if (response.status === 202) {
        const data = JSON.parse(payload.data);
        setUser({
          id: data.id,
          first_name: data.f_name,
          last_name: data.l_name,
          profile_picture: data.profilePic,
          families: [],
        });
      } else {
        setUser(null);
        setProviders(payload.providers ?? []);
      }
      setUnavailable(false);
    } catch {
      if (id === revision.current) setUnavailable(true);
    } finally {
      if (id === revision.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // A cached display name isn't proof of a valid session on a shared device.
    const checkSession = () => {
      void refreshUser();
    };
    checkSession();
    const checkVisible = () => {
      if (!document.hidden) checkSession();
    };
    const checkRestored = (event: PageTransitionEvent) => {
      if (event.persisted) checkSession();
    };
    document.addEventListener("visibilitychange", checkVisible);
    window.addEventListener("pageshow", checkRestored);
    window.addEventListener("heartbox:session", checkSession);
    return () => {
      document.removeEventListener("visibilitychange", checkVisible);
      window.removeEventListener("pageshow", checkRestored);
      window.removeEventListener("heartbox:session", checkSession);
    };
  }, [refreshUser]);

  return (
    <UserContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        unavailable,
        providers,
        refreshUser,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}
