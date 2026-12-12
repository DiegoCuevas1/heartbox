"use client";

import { useState } from "react";
import { FiUserPlus } from "react-icons/fi";
import toast from "react-hot-toast";
import { useNotifications } from "@/context/NotificationContext";
import { apiError, apiFetch } from "@/utils/api";
import ConfirmDialog from "@/components/modals/ConfirmDialog";
import type { User } from "@/app/types";

const results = {
  request: "Connection request sent.",
  cancel: "Request canceled.",
  remove: "Connection removed.",
  accept: "Connection accepted.",
  decline: "Request declined.",
};

type Action = keyof typeof results;

export default function ConnectionActions({
  person,
  onChange,
}: {
  person: Pick<
    User,
    | "id"
    | "first_name"
    | "connectionStatus"
    | "connectionId"
    | "isIncomingRequest"
  >;
  onChange: () => void;
}) {
  const { refreshCount } = useNotifications();
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);

  async function update(action: Action) {
    if (busy) return;
    setBusy(true);
    const respond = action === "accept" || action === "decline";
    try {
      const response = await apiFetch(
        `/api/connections/${respond ? "respond" : action}`,
        {
          method: respond ? "PATCH" : action === "remove" ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            respond
              ? { connectionId: person.connectionId, action }
              : { userId: person.id },
          ),
        },
      );
      if (response.ok) toast.success(results[action]);
      else
        toast.error(
          await apiError(response, "This request is no longer available."),
        );
      onChange();
      void refreshCount();
    } catch {
      toast.error("Couldn’t update this connection. Please try again.");
    } finally {
      setBusy(false);
      setRemoving(false);
    }
  }

  if (person.connectionStatus === "ACCEPTED")
    return (
      <>
        <button className="hb-secondary" onClick={() => setRemoving(true)}>
          Remove connection
        </button>
        {removing && (
          <ConfirmDialog
            title="Remove connection?"
            message={`Remove ${person.first_name} from your connections? This won’t change any shared HeartBox memberships.`}
            confirm="Remove"
            busy={busy}
            onClose={() => setRemoving(false)}
            onConfirm={() => update("remove")}
          />
        )}
      </>
    );

  if (person.connectionStatus === "PENDING") {
    return person.isIncomingRequest ? (
      <div className="flex flex-wrap gap-2">
        <button
          className="hb-button"
          disabled={busy}
          onClick={() => update("accept")}
        >
          Accept
        </button>
        <button
          className="hb-secondary"
          disabled={busy}
          onClick={() => update("decline")}
        >
          Decline
        </button>
      </div>
    ) : (
      <button
        className="hb-secondary"
        disabled={busy}
        onClick={() => update("cancel")}
      >
        Cancel request
      </button>
    );
  }

  return (
    <button
      className="hb-button"
      disabled={busy}
      onClick={() => update("request")}
    >
      <FiUserPlus aria-hidden />
      Add connection
    </button>
  );
}
