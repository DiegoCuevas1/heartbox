import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useFamilies } from "@/context/FamilyContext";
import { useNotifications } from "@/context/NotificationContext";
import { apiError, apiFetch } from "@/utils/api";
import Link from "next/link";
import {
  FiCheck,
  FiHeart,
  FiMessageCircle,
  FiUserPlus,
  FiUsers,
} from "react-icons/fi";
import { cldImage } from "@/utils/media";
import ConnectionActions from "../profile/ConnectionActions";
import type { NotificationType } from "../types/notification";

const labels: Record<string, string> = {
  CONNECTION_REQUEST: "sent you a connection request",
  CONNECTION_ACCEPTED: "is now connected with you",
  COMMENT: "left a comment",
  LIKE: "liked your relic",
  POST_MENTION: "mentioned you in a relic",
  GROUP_JOIN: "joined",
  GROUP_INVITATION: "invited you to join",
};

export default function Notification({
  item,
  onRead,
  onResponse,
  busy,
}: {
  item: NotificationType;
  onRead: () => void;
  onResponse: () => void;
  busy: boolean;
}) {
  const person = item.sender_details;
  const family = item.family_details;
  const kind = item.notification_type;
  const Icon =
    kind === "LIKE"
      ? FiHeart
      : kind === "COMMENT"
        ? FiMessageCircle
        : family
          ? FiUsers
          : FiUserPlus;
  const invitation = kind === "GROUP_INVITATION" && family;
  const path = item.post_id
    ? `/posts/${item.post_id}`
    : family && !invitation
      ? `/families/${family.id}`
      : `/profile/${person.id}`;

  return (
    <li
      className={`flex items-start gap-3 p-4 sm:px-6 sm:py-5 ${!item.read ? "bg-[var(--sky)]" : ""}`}
    >
      <div className="min-w-0 flex-1">
        <Link
          href={path}
          onClick={item.read ? undefined : onRead}
          className="group flex items-start gap-3"
        >
          <span className="relative shrink-0">
            <Image
              unoptimized
              alt=""
              src={cldImage(person.profile_picture, 100)}
              width={44}
              height={44}
              className="h-11 w-11 rounded-full bg-sky-50 object-cover"
            />
            <span
              className={`absolute -bottom-1 -right-1 rounded-full bg-white p-1 shadow-sm ${kind === "LIKE" ? "text-berry" : "text-brand"}`}
            >
              <Icon size={14} aria-hidden />
            </span>
          </span>
          <div className="min-w-0 break-words">
            {!item.read && <span className="sr-only">Unread. </span>}
            <p className="group-hover:text-brand">
              <strong>
                {person.first_name} {person.last_name}
              </strong>{" "}
              {labels[kind] || "shared an update"}
              {family && <strong> {family.family_name}</strong>}
            </p>
            {item.comment_message && (
              <p className="mt-1 line-clamp-2 text-sm text-muted">
                {item.comment_message}
              </p>
            )}
            <time
              dateTime={item.timestamp}
              className="mt-1 block text-xs text-muted"
            >
              {new Date(item.timestamp).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </time>
          </div>
        </Link>
        {invitation && (
          <Invitation
            id={item.id}
            familyId={family.id}
            onResponse={onResponse}
          />
        )}
        {kind === "CONNECTION_REQUEST" && item.connection_id && (
          <div className="mt-3 sm:ml-14">
            <ConnectionActions
              person={{
                ...person,
                connectionId: item.connection_id,
                connectionStatus: "PENDING",
                isIncomingRequest: true,
              }}
              onChange={onResponse}
            />
          </div>
        )}
      </div>
      {!item.read && (
        <button
          className="group grid h-10 w-10 place-items-center rounded-full hover:bg-white"
          disabled={busy}
          aria-label="Mark as read"
          title="Mark as read"
          onClick={onRead}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-brand group-hover:hidden" />
          <FiCheck className="hidden text-brand group-hover:block" />
        </button>
      )}
    </li>
  );
}

function Invitation({
  id,
  familyId,
  onResponse,
}: {
  id: number;
  familyId: number;
  onResponse: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const { refreshFamilies } = useFamilies();
  const { refreshCount } = useNotifications();
  const router = useRouter();
  async function respond(action: "accept" | "decline") {
    setBusy(true);
    try {
      const result = await apiFetch("/api/user/invitations/" + id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!result.ok) toast.error(await apiError(result));
      else if (action === "accept") {
        await refreshFamilies();
        router.push("/families/" + familyId);
      }
      void refreshCount();
      onResponse();
    } catch {
      toast.error("Couldn’t update the invitation. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2 sm:ml-14">
      <button
        className="hb-button"
        disabled={busy}
        onClick={() => respond("accept")}
      >
        Join HeartBox
      </button>
      <button
        className="hb-secondary"
        disabled={busy}
        onClick={() => respond("decline")}
      >
        Decline
      </button>
    </div>
  );
}
