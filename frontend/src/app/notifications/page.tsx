"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FiBell, FiCheck } from "react-icons/fi";
import { useNotifications } from "@/context/NotificationContext";
import { useApiData } from "@/hooks/useApiData";
import { apiFetch } from "@/utils/api";
import type { NotificationType } from "../types/notification";
import Notification from "./notification";

const pageSize = 20;

export default function Notifications() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  return (
    <div className="space-y-5">
      <h1 className="hb-title">Notifications</h1>
      <div className="flex gap-2">
        {["All", "Unread"].map((label, index) => (
          <button
            key={label}
            aria-pressed={unreadOnly === !!index}
            className="rounded-full px-4 py-2 text-sm font-bold text-muted aria-pressed:bg-[var(--tint)] aria-pressed:text-brand"
            onClick={() => setUnreadOnly(!!index)}
          >
            {label}
          </button>
        ))}
      </div>
      <List key={String(unreadOnly)} unreadOnly={unreadOnly} />
    </div>
  );
}

function List({ unreadOnly }: { unreadOnly: boolean }) {
  const url = `/api/user/notifications?limit=${pageSize + 1}&unread_only=${unreadOnly}`;
  const { data, setData, error, retry } = useApiData<NotificationType[]>(url);
  const { refreshCount, unreadCount } = useNotifications();
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(pageSize);

  async function loadMore() {
    if (busy || !data) return;
    setBusy(true);
    try {
      const response = await apiFetch(`${url}&before=${data[limit - 1].id}`);
      if (!response.ok) throw new Error();
      const next: NotificationType[] = await response.json();
      setData((current) => current && [...current.slice(0, limit), ...next]);
      setLimit(limit + pageSize);
    } catch {
      toast.error("Couldn’t load older notifications.");
    } finally {
      setBusy(false);
    }
  }

  async function markRead(id?: number) {
    if (busy) return;
    setBusy(true);
    try {
      const endpoint = id ? `${id}/read` : "mark-all-read";
      const response = await apiFetch(`/api/user/notification/${endpoint}`, {
        method: "POST",
      });
      if (!response.ok) throw new Error();
      setData(
        (current) =>
          current &&
          current.map((item) =>
            !id || item.id === id ? { ...item, read: true } : item,
          ),
      );
      void refreshCount();
    } catch {
      toast.error("Couldn’t mark notifications as read.");
    } finally {
      setBusy(false);
    }
  }

  if (error)
    return (
      <div role="alert" className="hb-card space-y-3 p-6 text-center">
        <p>Couldn’t load notifications.</p>
        <button className="hb-secondary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  if (!data)
    return (
      <p role="status" className="text-muted">
        Loading notifications…
      </p>
    );

  const visible = data
    .slice(0, limit)
    .filter((item) => !unreadOnly || !item.read);
  const canLoadMore = data.length > limit && (!unreadOnly || !data[limit].read);
  const hasUnread = data.some((item) => !item.read) || unreadCount > 0;

  return (
    <>
      {hasUnread && (
        <button
          className="inline-flex items-center gap-2 text-sm font-bold text-brand hover:underline"
          disabled={busy}
          onClick={() => markRead()}
        >
          <FiCheck aria-hidden />
          Mark all as read
        </button>
      )}
      {visible.length > 0 ? (
        <ul className="hb-card divide-y divide-slate-100 overflow-hidden">
          {visible.map((item) => (
            <Notification
              key={item.id}
              item={item}
              busy={busy}
              onRead={() => markRead(item.id)}
              onResponse={() => {
                setLimit(pageSize);
                retry();
              }}
            />
          ))}
        </ul>
      ) : (
        !canLoadMore && (
          <div className="hb-card space-y-3 px-5 py-12 text-center">
            <FiBell size={28} className="mx-auto text-brand" />
            <h2 className="text-xl">
              {unreadOnly ? "You’re all caught up" : "No notifications yet"}
            </h2>
            <p className="text-muted">
              New members, connection requests, likes and comments will appear
              here.
            </p>
          </div>
        )
      )}
      {canLoadMore && (
        <div className="text-center">
          <button className="hb-secondary" disabled={busy} onClick={loadMore}>
            Load older notifications
          </button>
        </div>
      )}
    </>
  );
}
