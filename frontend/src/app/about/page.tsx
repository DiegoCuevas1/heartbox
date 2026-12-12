import Link from "next/link";
import Image from "next/image";

export const metadata = { title: "About us" };

export default function About() {
  return (
    <article className="mx-auto max-w-2xl px-4 py-8 lg:px-0">
      <h1 className="hb-title mb-6">About HeartBox</h1>
      <div className="hb-card overflow-hidden">
        <Image
          src="/images/home_family.jpg"
          width={900}
          height={460}
          alt="A parent and child watching the sun set over a field"
          className="aspect-[2/1] w-full object-cover"
        />
        <div className="space-y-5 p-6 leading-7 sm:p-9">
          <h2 className="text-2xl">Leave your mark today</h2>
          <p>
            Who taught you to make that birthday cake? What happened just before
            everyone started laughing in the photo? HeartBox gives the people
            who were there a place to tell the story together.
          </p>
          <p>
            Start a private HeartBox and share its invite code with your family
            or friends. Add a photo, video or note as a relic. Everyone in that
            HeartBox can leave a comment and add their side of the story.
          </p>
          <p className="text-sm text-muted">
            Created by Diego Cuevas, Kyle Mantovani and Rob Mantovani.
          </p>
          <Link className="hb-secondary" href="/faq">
            Frequently asked questions
          </Link>
        </div>
      </div>
    </article>
  );
}
