import Link from "next/link";
import Image from "next/image";
import { FiArrowRight, FiLock, FiImage, FiUsers } from "react-icons/fi";
import styles from "./home.module.css";

function Scrapbook() {
  return (
    <div className={styles.album} aria-hidden="true">
      <figure className={styles.sunset}>
        <Image
          src="/images/home_family.jpg"
          alt=""
          width={640}
          height={460}
          priority
        />
        <figcaption>Golden hour</figcaption>
      </figure>
      <figure className={styles.beach}>
        <Image
          src="/images/beach.png"
          alt=""
          width={640}
          height={640}
          priority
        />
        <figcaption>Summer ’98</figcaption>
      </figure>
      <svg
        viewBox="0 0 86 80"
        className={styles.heart}
        fill="none"
        stroke="currentColor"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M40 70C37 62 3 42 6 23C9 3 30 12 37 29C42 3 70 -7 76 14C80 29 55 53 40 70Z" />
      </svg>
      <svg
        viewBox="0 0 102 67"
        className={styles.lines}
        fill="none"
        stroke="currentColor"
        strokeWidth="5.5"
        strokeLinecap="round"
      >
        <path d="M12 44Q11 34 8 15M29 48L46 6M45 59Q63 46 86 39" />
      </svg>
    </div>
  );
}

const features = [
  {
    Icon: FiLock,
    title: "Private by invitation",
    copy: "Start a HeartBox and invite family with a code. Only members can see what’s inside.",
  },
  {
    Icon: FiImage,
    title: "More than photos",
    copy: "Save a video, a handwritten recipe or a story. Each memory becomes a relic.",
  },
  {
    Icon: FiUsers,
    title: "A shared timeline",
    copy: "Relive birthdays and holidays together. Add a comment or a heart to a favorite memory.",
  },
];

export default function Home() {
  return (
    <>
      <section className={styles.hero}>
        <div className={styles.spread}>
          <div className={styles.intro}>
            <h1>
              Family memories,
              <br />
              <span>
                kept close.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 360 24"
                  fill="none"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M5 19Q145 -7 355 13Q180 7 5 23Z"
                    fill="currentColor"
                  />
                </svg>
              </span>
            </h1>
            <p>
              A private place to share the photos, stories and traditions that
              make your family yours.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/auth/sign-up"
                className="hb-button !gap-3 !rounded-full !px-6 !py-4 !text-base"
              >
                Get started <FiArrowRight size={19} />
              </Link>
              <Link
                href="#how-it-works"
                className="rounded-full px-2 py-3 font-bold hover:text-brand"
              >
                How it works
              </Link>
            </div>
          </div>
          <Scrapbook />
        </div>
      </section>
      <section
        id="how-it-works"
        className="border-t border-[var(--line)] bg-white"
      >
        <div className="mx-auto grid max-w-[1250px] gap-8 px-6 py-12 sm:px-10 md:grid-cols-3 lg:gap-14 lg:py-16">
          {features.map(({ Icon, title, copy }) => (
            <div key={title} className="flex gap-4 md:block lg:flex">
              <span className="mb-4 grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--tint)] text-brand">
                <Icon size={23} />
              </span>
              <div>
                <h2 className="mb-2 text-lg font-extrabold tracking-tight">
                  {title}
                </h2>
                <p className="text-[15px] leading-7 text-muted">{copy}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <footer className="flex flex-wrap items-center justify-center gap-6 border-t border-[var(--line)] px-5 py-8 text-sm font-bold text-muted">
        <Link href="/about" className="hover:text-brand">
          About HeartBox
        </Link>
        <Link href="/faq" className="hover:text-brand">
          FAQ
        </Link>
        <Link href="/auth/sign-up" className="text-brand hover:underline">
          Create an account
        </Link>
      </footer>
    </>
  );
}
