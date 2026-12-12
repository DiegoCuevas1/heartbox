"use client";

import { use } from "react";
import { memberCount } from "../../card";
import FamilyView, { BackLink, InviteCode } from "../FamilyView";
import MemberList from "../MemberView";

export default function Members({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <FamilyView id={id}>
      {(family) => (
        <div className="space-y-5">
          <BackLink family={family} />
          <h1 className="hb-title">{memberCount(family)}</h1>
          <section className="hb-card p-5">
            <InviteCode family={family} />
            <p className="mt-2 text-sm text-muted">
              Only share this code with people you want to see all the relics in
              this HeartBox.
            </p>
          </section>
          <div className="hb-card px-5 py-2">
            <MemberList family={family} />
          </div>
        </div>
      )}
    </FamilyView>
  );
}
