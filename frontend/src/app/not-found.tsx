import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl space-y-5 px-5 py-20 text-center">
      <h1 className="text-3xl">Page not found</h1>
      <p className="text-muted">
        This link may have changed or the page may have been removed.
      </p>
      <Link className="hb-button" href="/">
        Return to HeartBox
      </Link>
    </div>
  );
}
