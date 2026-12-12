import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import Dialog from "@/components/modals/Dialog";
import { useUserContext } from "@/context/AuthContext";
import { apiError, apiFetch } from "@/utils/api";
import PhotoField, { photoFormData } from "@/app/families/PhotoField";
import type { User } from "@/app/types";

export default function EditProfile({
  person,
  onClose,
  onSave,
}: {
  person: User;
  onClose: () => void;
  onSave: (updated: User) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { refreshUser } = useUserContext();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const body = await photoFormData(event.currentTarget, "profile_picture");
      const response = await apiFetch("/api/user/profile", {
        method: "PATCH",
        body,
      });
      if (!response.ok) {
        setError(await apiError(response));
        return;
      }
      const updated = await response.json();
      onSave(updated);
      void refreshUser();
      toast.success("Profile updated.");
      onClose();
    } catch {
      setError("Couldn’t save your profile. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Edit profile" busy={busy} onClose={onClose}>
      <form onSubmit={save}>
        <fieldset className="min-w-0 space-y-4" disabled={busy}>
          <PhotoField name="profile_picture" current={person.profile_picture} />
          <label className="hb-label">
            First name
            <input
              className="hb-input"
              name="first_name"
              autoComplete="given-name"
              defaultValue={person.first_name}
              required
              maxLength={20}
            />
          </label>
          <label className="hb-label">
            Last name
            <input
              className="hb-input"
              name="last_name"
              autoComplete="family-name"
              defaultValue={person.last_name}
              required
              maxLength={20}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button className="hb-secondary" type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="hb-button" type="submit">
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
