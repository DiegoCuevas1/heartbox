"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Family } from "@/app/types";
import { apiFetch } from "@/utils/api";

const FamilyContext = createContext<{
  families: Family[];
  loading: boolean;
  error: string;
  refreshFamilies: () => Promise<void>;
} | null>(null);

export function useFamilies() {
  const context = useContext(FamilyContext);
  if (!context) throw new Error("FamilyProvider is missing");
  return context;
}

// Only mounted for the active signed-in account.
export function FamilyProvider({ children }: { children: React.ReactNode }) {
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const revision = useRef(0);
  const refreshFamilies = useCallback(async () => {
    const id = ++revision.current;
    try {
      const response = await apiFetch("/api/user/families", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (id === revision.current) {
        setFamilies(data);
        setError("");
      }
    } catch {
      if (id === revision.current) setError("Couldn’t load your HeartBoxes.");
    } finally {
      if (id === revision.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void refreshFamilies();
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [refreshFamilies]);

  return (
    <FamilyContext.Provider
      value={{ families, loading, error, refreshFamilies }}
    >
      {children}
    </FamilyContext.Provider>
  );
}
