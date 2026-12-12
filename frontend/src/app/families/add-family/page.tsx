import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";
import Form from "./form";

export default async function AddFamily({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <Link
        href="/families"
        className="inline-flex items-center gap-2 text-sm font-bold text-brand hover:underline"
      >
        <FiArrowLeft aria-hidden /> HeartBoxes
      </Link>
      <h1 className="hb-title">Create or join a HeartBox</h1>
      <Form initialJoin={(await searchParams).mode === "join"} />
      <p className="text-center text-sm text-muted">
        Need help?{" "}
        <Link href="/faq" className="font-bold text-brand hover:underline">
          Read the FAQ
        </Link>
      </p>
    </div>
  );
}
