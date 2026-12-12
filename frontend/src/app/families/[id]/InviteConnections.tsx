"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import { FiUserPlus } from "react-icons/fi";
import type { Family, User } from "@/app/types";
import Dialog from "@/components/modals/Dialog";
import { ListSkeleton } from "@/components/PageSkeleton";
import { useFamilies } from "@/context/FamilyContext";
import { useApiData } from "@/hooks/useApiData";
import { apiError, apiFetch } from "@/utils/api";
import { cldImage } from "@/utils/media";

export default function InviteConnections({ family }: { family: Family }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        className="hb-secondary"
        onClick={() => setOpen(true)}
      >
        <FiUserPlus />
        Invite connections
      </button>
      {open && (
        <Dialog title="Invite connections" busy={busy} onClose={close}>
          <Suspense fallback={<ListSkeleton />}>
            <Picker
              key={family.invites_remaining}
              family={family}
              close={close}
              busy={busy}
              setBusy={setBusy}
            />
          </Suspense>
        </Dialog>
      )}
    </>
  );
}

function Picker({
  family,
  close,
  busy,
  setBusy,
}: {
  family: Family;
  close: () => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}) {
  const { data, error, retry } = useApiData<User[]>("/api/user/connections");
  const { refreshFamilies } = useFamilies();
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  if (error) {
    return (
      <button className="hb-secondary" onClick={retry}>
        Retry loading connections
      </button>
    );
  }
  const available = data.filter(
    (person) => !family.members.some((m) => m.id === person.id),
  );
  if (!available.length) {
    return (
      <p className="text-muted">
        No other connections to invite yet. You can also share the invite code
        with someone you trust.
      </p>
    );
  }

  async function invite() {
    setBusy(true);
    try {
      const result = await apiFetch(
        "/api/user/families/" + family.id + "/invite",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userIds: selected }),
        },
      );
      if (result.status === 409) {
        toast.error(await apiError(result, "The invite count changed."));
        close();
        await refreshFamilies();
        return;
      }
      if (!result.ok) return setMessage(await apiError(result));
      toast.success(
        selected.length === 1 ? "Invitation sent" : "Invitations sent",
      );
      close();
    } catch {
      setMessage("Couldn’t send invitations. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p className="break-words text-sm text-muted">
        Anyone who joins {family.family_name} can see every relic. Pending
        invitations don’t reserve a spot.
      </p>
      <p role="status" className="my-3 text-sm font-bold text-brand">
        {selected.length} of {family.invites_remaining} selected
      </p>
      <div className="max-h-[42dvh] space-y-2 overflow-y-auto">
        {available.map((person) => (
          <label
            key={person.id}
            className="flex cursor-pointer items-center gap-3 rounded-xl bg-main p-3 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
          >
            <Image
              src={cldImage(person.profile_picture, 96)}
              alt=""
              unoptimized
              width={40}
              height={40}
              className="h-10 w-10 rounded-full object-cover"
            />
            <span className="min-w-0 break-words text-sm font-semibold">
              {person.first_name} {person.last_name}
              {person.relationship && (
                <span className="block text-xs text-muted">
                  {person.relationship}
                </span>
              )}
            </span>
            <input
              className="ml-auto h-5 w-5 shrink-0"
              type="checkbox"
              checked={selected.includes(person.id)}
              disabled={
                busy ||
                (selected.length >= family.invites_remaining &&
                  !selected.includes(person.id))
              }
              onChange={(e) =>
                setSelected(
                  e.target.checked
                    ? [...selected, person.id]
                    : selected.filter((id) => id !== person.id),
                )
              }
            />
          </label>
        ))}
      </div>
      {message && (
        <p role="alert" className="mt-3 text-sm text-berry">
          {message}
        </p>
      )}
      <button
        className="hb-button mt-5 w-full"
        onClick={invite}
        disabled={busy || !selected.length}
      >
        {busy ? "Sending…" : "Send invitations"}
      </button>
    </>
  );
}
