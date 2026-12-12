"use client";

import Image from "next/image";
import Link from "next/link";
import { use, useState } from "react";
import { FiEdit2, FiLock } from "react-icons/fi";
import { useUserContext } from "@/context/AuthContext";
import { useApiData } from "@/hooks/useApiData";
import { cldImage } from "@/utils/media";
import ConnectionsModal from "@/components/modals/ConnectionsModal";
import PostFeed from "@/app/timeline/PostFeed";
import type { User } from "@/app/types";
import ConnectionActions from "../ConnectionActions";
import EditProfile from "./EditProfile";

export default function ProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <Profile key={id} id={id} />;
}

function Profile({ id }: { id: string }) {
  const { user } = useUserContext();
  const {
    data: person,
    setData,
    error,
    retry,
  } = useApiData<User>(`/api/user/users?userId=${encodeURIComponent(id)}`);
  const [dialog, setDialog] = useState<"connections" | "edit" | null>(null);

  if (error)
    return (
      <section className="hb-card space-y-4 p-8 text-center">
        <FiLock className="mx-auto text-brand" size={28} />
        <h1 className="text-2xl">Profile unavailable</h1>
        <p className="text-muted">
          This profile may be private. You can still respond to connection
          requests in Notifications.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link className="hb-button" href="/notifications">
            Notifications
          </Link>
          <button className="hb-secondary" onClick={retry}>
            Try again
          </button>
        </div>
      </section>
    );
  if (!person)
    return (
      <p role="status" className="text-muted">
        Loading profile…
      </p>
    );

  const own = user?.id === person.id;
  const count = person.connection_count ?? 0;
  const connections = `${count} ${count === 1 ? "connection" : "connections"}`;

  return (
    <div className="space-y-5">
      <section className="hb-card flex flex-wrap items-center gap-5 p-5 sm:p-7">
        <Image
          unoptimized
          alt=""
          src={cldImage(person.profile_picture, 240)}
          width={100}
          height={100}
          className="h-20 w-20 shrink-0 rounded-full bg-sky-50 object-cover sm:h-24 sm:w-24"
        />
        <div className="min-w-0 flex-1 basis-40">
          <h1 className="hb-title">
            {person.first_name} {person.last_name}
          </h1>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-bold text-brand">
            {own ? (
              <>
                <button
                  className="hover:underline"
                  onClick={() => setDialog("connections")}
                >
                  {connections}
                </button>
                <Link className="hover:underline" href="/families">
                  {person.families.length}{" "}
                  {person.families.length === 1 ? "HeartBox" : "HeartBoxes"}
                </Link>
              </>
            ) : (
              <span className="text-muted">{connections}</span>
            )}
          </div>
        </div>
        {own ? (
          <button className="hb-secondary" onClick={() => setDialog("edit")}>
            <FiEdit2 aria-hidden />
            Edit profile
          </button>
        ) : (
          <ConnectionActions
            person={person}
            onChange={() => {
              setData(null);
              retry();
            }}
          />
        )}
      </section>
      {own && dialog === "edit" && (
        <EditProfile
          person={person}
          onSave={setData}
          onClose={() => setDialog(null)}
        />
      )}
      {own && dialog === "connections" && (
        <ConnectionsModal onChange={retry} onClose={() => setDialog(null)} />
      )}
      <h2 className="pt-2 text-2xl">{own ? "My relics" : "Shared relics"}</h2>
      <PostFeed
        key={JSON.stringify([
          person.first_name,
          person.last_name,
          person.profile_picture,
        ])}
        path={`/api/user/posts?userId=${person.id}`}
        empty={
          <div className="hb-card space-y-4 p-8 text-center text-muted">
            {own ? (
              <>
                <p>Your relics will appear here.</p>
                <Link
                  className="hb-button"
                  href={
                    person.families.length
                      ? "/create-post"
                      : "/families/add-family"
                  }
                >
                  {person.families.length
                    ? "Add a relic"
                    : "Create or join a HeartBox"}
                </Link>
              </>
            ) : (
              <p>No relics in your shared HeartBoxes yet.</p>
            )}
          </div>
        }
      />
    </div>
  );
}
