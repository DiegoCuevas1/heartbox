import { Suspense } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import CreateRelic from "./form";

export default function CreatePostPage() {
  return (
    <>
      <h1 className="hb-title mb-5">Add a relic</h1>
      <Suspense fallback={<PageSkeleton />}>
        <CreateRelic />
      </Suspense>
    </>
  );
}
