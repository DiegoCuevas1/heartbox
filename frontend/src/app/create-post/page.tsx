import { Suspense } from "react";
import CreateRelic from "./form";

export default function CreatePostPage() {
  return (
    <>
      <h1 className="hb-title mb-5">Add a relic</h1>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <CreateRelic />
      </Suspense>
    </>
  );
}
