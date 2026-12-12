"use client";

import { use, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import type { Family, User } from "@/app/types";
import { useFamilies } from "@/context/FamilyContext";
import { useNotifications } from "@/context/NotificationContext";
import ConfirmDialog from "@/components/modals/ConfirmDialog";
import { apiFetch, apiError } from "@/utils/api";
import FamilyFields from "../../FamilyFields";
import { photoFormData } from "../../PhotoField";
import FamilyView, { BackLink, InviteCode } from "../FamilyView";
import MemberList from "../MemberView";

type Change = {
  title: string;
  message: string;
  confirm: string;
  success: string;
  endpoint: string;
  body: Record<string, string | number>;
  method?: "POST" | "PATCH";
  leave?: boolean;
};

export default function FamilySettings({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <FamilyView id={id}>
      {(family) => <Settings key={family.id} family={family} />}
    </FamilyView>
  );
}

function Settings({ family }: { family: Family }) {
  const { refreshFamilies } = useFamilies();
  const { refreshCount } = useNotifications();
  const router = useRouter();
  const [change, setChange] = useState<Change | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = `/api/user/families/${family.id}`;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const body = await photoFormData(event.currentTarget, "family_picture");
      const response = await apiFetch(`${url}/settings`, {
        method: "PATCH",
        body,
      });
      if (!response.ok) {
        setError(await apiError(response));
        return;
      }
      await refreshFamilies();
      toast.success("Changes saved.");
    } catch {
      setError("Couldn’t save your changes. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmChange() {
    if (!change || busy) return;
    setBusy(true);
    try {
      const response = await apiFetch(change.endpoint, {
        method: change.method ?? "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change.body),
      });
      setChange(null);
      if (!response.ok) {
        toast.error(await apiError(response));
        if (response.status === 409) await refreshFamilies();
        return;
      }
      toast.success(change.success);
      if (change.leave) router.replace("/families");
      await Promise.all([refreshFamilies(), refreshCount()]);
    } catch {
      setChange(null);
      toast.error("Couldn’t reach HeartBox. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function remove(member: User) {
    setChange({
      title: "Remove member?",
      message: `${member.first_name} ${member.last_name} will lose access. Removing a member won’t restore an invite.${
        family.invites_remaining
          ? " The code will change and pending invitations will expire."
          : ""
      }`,
      confirm: "Remove member",
      success: family.invites_remaining
        ? "Member removed and invite code replaced."
        : "Member removed.",
      method: "POST",
      endpoint: `${url}/remove-member`,
      body: { userId: member.id },
    });
  }

  return (
    <div className="space-y-5">
      <BackLink family={family} />
      <h1 className="hb-title">HeartBox settings</h1>
      {family.is_creator && (
        <form onSubmit={save} className="hb-card p-5 sm:p-6">
          <fieldset disabled={busy} className="min-w-0 space-y-5">
            <legend className="text-xl font-bold">Details</legend>
            <FamilyFields family={family} />
            {error && (
              <p role="alert" className="text-rose-700">
                {error}
              </p>
            )}
            <button type="submit" className="hb-button">
              {busy && !change ? "Saving…" : "Save changes"}
            </button>
          </fieldset>
        </form>
      )}
      <section className="hb-card space-y-3 p-5 sm:p-6">
        <h2 className="text-xl">Invite members</h2>
        {family.invites_remaining > 0 && (
          <p className="text-sm text-muted">
            Each person who joins uses one invite and can see every relic in
            this HeartBox. Share the code privately.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <InviteCode family={family} />
          {family.is_creator && family.invites_remaining > 0 && (
            <button
              className="hb-secondary"
              disabled={busy}
              onClick={() =>
                setChange({
                  title: "Replace invite code?",
                  message:
                    "The current code and pending invitations will stop working. Members keep access and your remaining invite count stays the same.",
                  confirm: "Replace code",
                  success: "Invite code replaced.",
                  endpoint: `${url}/settings`,
                  body: { regenerate_invite_code: "true" },
                })
              }
            >
              Replace code
            </button>
          )}
        </div>
      </section>
      <section className="hb-card space-y-2 p-5 sm:p-6">
        <h2 className="text-xl">Members ({family.member_count})</h2>
        <MemberList family={family} onRemove={busy ? undefined : remove} />
      </section>
      <section className="hb-card space-y-3 p-5 sm:p-6">
        <h2 className="text-xl">Leave this HeartBox</h2>
        {!family.members.length ? (
          <p className="text-muted">
            You’re the only member. A HeartBox needs at least one active member.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">
              You’ll lose access to the wall. Your relics will stay visible to
              members.
              {family.is_creator &&
                " The longest-standing member will take over as manager."}
            </p>
            <button
              className="hb-secondary text-rose-700"
              disabled={busy}
              onClick={() =>
                setChange({
                  title: "Leave this HeartBox?",
                  message: family.invites_remaining
                    ? `Rejoining ${family.family_name} will use another invite.`
                    : `You won’t be able to rejoin ${family.family_name} during the beta because all invites have been used.`,
                  confirm: "Leave HeartBox",
                  success: "You left the HeartBox.",
                  endpoint: "/api/user/families/leave-family",
                  body: { familyId: family.id },
                  leave: true,
                })
              }
            >
              Leave HeartBox
            </button>
          </>
        )}
      </section>
      {change && (
        <ConfirmDialog
          {...change}
          busy={busy}
          onClose={() => setChange(null)}
          onConfirm={confirmChange}
        />
      )}
    </div>
  );
}
