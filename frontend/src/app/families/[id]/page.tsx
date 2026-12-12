"use client";

import { use } from "react";
import Link from "next/link";
import { FiPlus, FiSettings, FiUsers } from "react-icons/fi";
import PostFeed from "@/app/timeline/PostFeed";
import { FamilyPhoto, memberCount } from "../card";
import FamilyView, { BackLink, InviteCode } from "./FamilyView";
import InviteConnections from "./InviteConnections";

export default function FamilyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <FamilyView id={id}>
      {(family) => (
        <div className="space-y-5">
          <BackLink />
          <section className="hb-card space-y-5 p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 sm:h-24 sm:w-24">
                <FamilyPhoto family={family} />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="hb-title">{family.family_name}</h1>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold text-brand">
                  <Link
                    className="inline-flex items-center gap-1.5 hover:underline"
                    href={`/families/${id}/members`}
                  >
                    <FiUsers aria-hidden />
                    {memberCount(family)}
                  </Link>
                  <Link
                    className="inline-flex items-center gap-1.5 hover:underline"
                    href={`/families/${id}/settings`}
                  >
                    <FiSettings aria-hidden />
                    Settings
                  </Link>
                </div>
              </div>
            </div>
            {family.family_description && (
              <p className="whitespace-pre-wrap break-words text-muted">
                {family.family_description}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <InviteCode family={family} />
              {family.is_creator && family.invites_remaining > 0 && (
                <InviteConnections family={family} />
              )}
            </div>
          </section>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <h2 className="text-2xl">Family wall</h2>
            <Link className="hb-button" href={`/create-post?familyId=${id}`}>
              <FiPlus aria-hidden />
              Add a relic
            </Link>
          </div>
          <PostFeed
            path={`/api/user/posts?familyId=${id}`}
            empty={
              <div className="hb-card space-y-2 px-6 py-10 text-center">
                <h3 className="text-xl">Share the first memory</h3>
                <p className="text-muted">
                  Add a photo, a family recipe or a story to start your wall.
                </p>
              </div>
            }
          />
        </div>
      )}
    </FamilyView>
  );
}
