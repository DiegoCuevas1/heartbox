"use client";

import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { FiChevronRight, FiSearch } from "react-icons/fi";
import type { Post } from "@/app/types/post";
import type { Family, User } from "@/app/types";
import PostCard from "@/components/postCard";
import { useApiData } from "@/hooks/useApiData";
import { cldImage } from "@/utils/media";

type SearchResults = {
  people: Pick<User, "id" | "first_name" | "last_name" | "profile_picture">[];
  families: Pick<Family, "id" | "family_name" | "family_picture">[];
  relics: Post[];
};

function Results({ query }: { query: string }) {
  const { data, error, retry } = useApiData<SearchResults>(
    `/api/user/search?q=${encodeURIComponent(query)}`,
  );
  if (error) {
    return (
      <div className="hb-card space-y-3 p-6 text-center" role="alert">
        <p>Couldn’t search your HeartBoxes.</p>
        <button className="hb-secondary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }
  if (!data)
    return (
      <p role="status" className="text-muted">
        Searching…
      </p>
    );

  const { people, families, relics } = data;
  if (!people.length && !families.length && !relics.length) {
    return (
      <div className="hb-card space-y-2 p-8 text-center" role="status">
        <h2 className="text-xl">No matches for “{query}”</h2>
        <p className="text-muted">
          Try a first name, a HeartBox name or a word from a relic.
        </p>
      </div>
    );
  }
  const groups = [
    {
      title: "HeartBoxes",
      items: families.map((family) => ({
        url: `/families/${family.id}`,
        name: family.family_name,
        picture: family.family_picture,
      })),
    },
    {
      title: "People",
      items: people.map((person) => ({
        url: `/profile/${person.id}`,
        name: `${person.first_name} ${person.last_name}`,
        picture: person.profile_picture,
      })),
    },
  ];

  return (
    <>
      {groups.map(
        ({ title, items }) =>
          items.length > 0 && (
            <section key={title}>
              <h2 className="mb-3 text-xl">{title}</h2>
              <ul className="hb-card divide-y divide-[var(--line)] px-4">
                {items.map(({ url, name, picture }) => (
                  <li key={url}>
                    <Link
                      href={url}
                      className="flex items-center gap-3 py-3 font-bold hover:text-brand"
                    >
                      <Image
                        unoptimized
                        src={cldImage(picture, 88)}
                        width={44}
                        height={44}
                        alt=""
                        className="h-11 w-11 shrink-0 rounded-full object-cover"
                      />
                      <span className="min-w-0 break-words">{name}</span>
                      <FiChevronRight
                        aria-hidden
                        className="ml-auto shrink-0"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {relics.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">Relics</h2>
          <div className="space-y-5">
            {relics.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Search() {
  const query = useSearchParams().get("q")?.trim() ?? "";
  return (
    <>
      <Form role="search" action="/search" className="flex gap-2">
        <input
          key={query}
          type="search"
          name="q"
          required
          minLength={2}
          defaultValue={query}
          className="hb-input flex-1"
          aria-label="Search HeartBox"
          placeholder="Relics, HeartBoxes and people"
        />
        <button className="hb-button" aria-label="Search">
          <FiSearch size={18} aria-hidden />
          <span className="hidden sm:inline">Search</span>
        </button>
      </Form>
      {query.length < 2 ? (
        <p className="text-muted">
          Enter at least two characters to search your HeartBoxes and
          connections.
        </p>
      ) : (
        <Results key={query} query={query} />
      )}
    </>
  );
}

export default function SearchPage() {
  return (
    <div className="space-y-5">
      <h1 className="hb-title">Search</h1>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <Search />
      </Suspense>
    </div>
  );
}
