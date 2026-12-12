"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { useApiData } from "@/hooks/useApiData";
import { cldImage } from "@/utils/media";
import { apiFetch, apiError } from "@/utils/api";
import type { User } from "@/app/types";
import Dialog from "./Dialog";
import ConnectionActions from "@/app/profile/ConnectionActions";

const labels = [
  "Mother",
  "Father",
  "Parent",
  "Sister",
  "Brother",
  "Sibling",
  "Daughter",
  "Son",
  "Child",
  "Partner",
  "Grandparent",
  "Grandchild",
  "Aunt",
  "Uncle",
  "Cousin",
  "Friend",
  "Colleague",
  "Other",
];

export default function ConnectionsModal({
  onClose,
  onChange,
}: {
  onClose: () => void;
  onChange: () => void;
}) {
  const { data, setData, error, retry } = useApiData<User[]>(
    "/api/user/connections",
  );
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const results = data?.filter((person) =>
    [person.first_name, person.last_name, person.relationship]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  async function label(person: User, relationship: string) {
    setSaving(true);
    try {
      const response = await apiFetch("/api/user/connections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: person.connectionId,
          relationship,
        }),
      });
      if (!response.ok) return toast.error(await apiError(response));
      setData(
        (previous) =>
          previous &&
          previous.map((user) =>
            user.id === person.id ? { ...user, relationship } : user,
          ),
      );
      toast.success("Relationship saved");
    } catch {
      toast.error("Couldn’t save this relationship.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog title="My connections" onClose={onClose} busy={saving}>
      {error ? (
        <div role="alert" className="space-y-3">
          <p>Couldn’t load your connections.</p>
          <button className="hb-secondary" onClick={retry}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status">Loading connections…</p>
      ) : !data.length ? (
        <p className="text-muted">
          Visit a family member’s profile to send your first connection request.
        </p>
      ) : (
        <>
          <input
            className="hb-input"
            type="search"
            aria-label="Search connections"
            placeholder="Search by name or relationship"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <p className="my-3 text-sm text-muted">
            Only you can see the relationships you choose.
          </p>
          {!results?.length && (
            <p role="status" className="text-muted">
              No matching connections.
            </p>
          )}
          <div className="divide-y divide-[var(--line)]">
            {results?.map((person) => {
              const name = person.first_name + " " + person.last_name;
              return (
                <div
                  key={person.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div className="flex min-w-0 flex-1 basis-36 items-center gap-3">
                    <Image
                      unoptimized
                      src={cldImage(person.profile_picture, 100)}
                      alt=""
                      width={44}
                      height={44}
                      className="h-11 w-11 shrink-0 rounded-full bg-main object-cover"
                    />
                    {person.connection_count === null ? (
                      <span className="min-w-0 break-words font-bold">
                        {name}
                      </span>
                    ) : (
                      <Link
                        href={"/profile/" + person.id}
                        onClick={onClose}
                        className="min-w-0 break-words font-bold hover:text-brand"
                      >
                        {name}
                      </Link>
                    )}
                  </div>
                  <select
                    value={person.relationship || ""}
                    disabled={saving}
                    className="hb-input w-auto py-2 text-sm"
                    aria-label={"Relationship to " + name}
                    onChange={(e) => label(person, e.target.value)}
                  >
                    <option value="">Relationship</option>
                    {labels.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                  {person.connection_count === null && (
                    <ConnectionActions
                      person={person}
                      onChange={() => {
                        retry();
                        onChange();
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </Dialog>
  );
}
