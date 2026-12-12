"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { FiBell, FiChevronRight, FiLock, FiUser } from "react-icons/fi";
import { ThemeToggle } from "@/components/layout/left-sidebar";
import Dialog from "@/components/modals/Dialog";
import { useUserContext } from "@/context/AuthContext";
import { useApiData } from "@/hooks/useApiData";
import { apiFetch, apiError } from "@/utils/api";

const channels = {
  notify_likes: "Hearts on your relics",
  notify_comments: "Comments and replies",
  notify_family: "New HeartBox members",
};

type Preferences = Record<keyof typeof channels, boolean> & {
  profile_visibility: string;
  has_password: boolean;
};

function AccountAction({
  deactivate,
  onClose,
}: {
  deactivate: boolean;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title = deactivate ? "Deactivate account" : "Change password";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (!deactivate && fields.new_password !== fields.confirm_password)
      return setError("The new passwords don’t match.");
    setBusy(true);
    try {
      const response = await apiFetch(
        deactivate ? "/api/user/deactivate" : "/api/user/change-password",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(fields),
        },
      );
      if (!response.ok) return setError(await apiError(response));
      if (deactivate) return window.location.replace("/home");
      toast.success("Password updated");
      onClose();
    } catch {
      setError("Couldn’t reach HeartBox. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={title} onClose={onClose} busy={busy}>
      <form className="space-y-4" onSubmit={submit}>
        {deactivate && (
          <p className="text-sm leading-relaxed text-muted">
            You’ll be signed out and your profile will be hidden. Your
            contributions will remain in shared HeartBoxes. Only a site
            administrator can reactivate your account.
          </p>
        )}
        <label className="hb-label">
          Current password
          <input
            className="hb-input"
            type="password"
            autoComplete="current-password"
            name="current_password"
            required
          />
        </label>
        {!deactivate && (
          <>
            <label className="hb-label">
              New password
              <input
                className="hb-input"
                name="new_password"
                type="password"
                minLength={8}
                autoComplete="new-password"
                required
              />
            </label>
            <label className="hb-label">
              Confirm new password
              <input
                className="hb-input"
                name="confirm_password"
                type="password"
                minLength={8}
                autoComplete="new-password"
                required
              />
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-berry">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="hb-secondary"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            className={"hb-button " + (deactivate ? "!bg-rose-700" : "")}
            disabled={busy}
          >
            {busy ? "Please wait…" : title}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export default function Settings() {
  const { user } = useUserContext();
  const { data, setData, error, retry } =
    useApiData<Preferences>("/api/user/settings");
  const [dialog, setDialog] = useState<"password" | "deactivate" | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(changes: Partial<Preferences>) {
    if (!data || busy) return;
    const previous = data;
    setData({ ...previous, ...changes });
    setBusy(true);
    try {
      const response = await apiFetch("/api/user/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      if (!response.ok) throw new Error(await apiError(response));
      setData(await response.json());
      toast.success("Settings saved");
    } catch {
      setData(previous);
      toast.error("Couldn’t save that change. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <div role="alert" className="hb-card space-y-3 p-6">
        <p>Couldn’t load your settings.</p>
        <button onClick={retry} className="hb-secondary">
          Try again
        </button>
      </div>
    );
  if (!data) return <p role="status">Loading settings…</p>;
  return (
    <div className="space-y-5">
      <h1 className="hb-title">Settings</h1>
      <section className="hb-card p-3">
        <Link className="hb-nav" href={"/profile/" + user?.id}>
          <FiUser />
          View and edit profile
          <FiChevronRight className="ml-auto" />
        </Link>
        <ThemeToggle />
        {data.has_password && (
          <button className="hb-nav" onClick={() => setDialog("password")}>
            <FiLock />
            Change password
            <FiChevronRight className="ml-auto" />
          </button>
        )}
      </section>
      <section className="hb-card space-y-3 p-6">
        <h2 className="flex items-center gap-2 text-xl">
          <FiLock className="text-brand" /> Privacy
        </h2>
        <label className="hb-label">
          Who can find and view your profile?
          <select
            className="hb-input"
            value={data.profile_visibility}
            disabled={busy}
            onChange={(event) =>
              save({ profile_visibility: event.target.value })
            }
          >
            <option value="circle">My HeartBoxes and connections</option>
            <option value="connections">Accepted connections only</option>
            <option value="private">Only me</option>
            <option value="everyone">Everyone signed in to HeartBox</option>
          </select>
        </label>
        <p className="text-sm leading-relaxed text-muted">
          Your name still appears with your contributions. Only fellow members
          can see a HeartBox’s relics.
        </p>
      </section>
      <section className="hb-card space-y-4 p-6">
        <h2 className="flex items-center gap-2 text-xl">
          <FiBell className="text-brand" /> Notifications
        </h2>
        {(Object.keys(channels) as (keyof typeof channels)[]).map((key) => (
          <label
            key={key}
            className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold"
          >
            {channels[key]}
            <input
              className="h-5 w-5"
              type="checkbox"
              checked={data[key]}
              disabled={busy}
              onChange={(event) => save({ [key]: event.target.checked })}
            />
          </label>
        ))}
        <p className="text-sm text-muted">
          Connection requests always appear in Notifications.
        </p>
      </section>
      {data.has_password && (
        <button
          className="px-2 text-sm font-bold text-berry hover:underline"
          onClick={() => setDialog("deactivate")}
        >
          Deactivate account
        </button>
      )}
      {dialog && (
        <AccountAction
          deactivate={dialog === "deactivate"}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
