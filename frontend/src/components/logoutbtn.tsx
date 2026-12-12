"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FiLogOut } from "react-icons/fi";
import { apiFetch } from "@/utils/api";

export default function LogoutButton() {
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    try {
      const response = await apiFetch("/api/user/logout", { method: "POST" });
      if (!response.ok && response.status !== 400) throw new Error();
      window.location.replace("/home");
    } catch {
      toast.error("Couldn’t sign out. Please try again.");
      setBusy(false);
    }
  }
  return (
    <button onClick={signOut} disabled={busy} className="hb-nav">
      <FiLogOut />
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
