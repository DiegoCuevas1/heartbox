import { notFound } from "next/navigation";
import Timeline from "@/app/timeline/Timeline";
import { RELIC_CATEGORIES } from "@/utils/categories";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  let slug: string;
  try {
    slug = decodeURIComponent(category)
      .toLowerCase()
      .replace(/-relics$/, "")
      .replace(/-/g, " ");
  } catch {
    notFound();
  }
  const name = RELIC_CATEGORIES.find((option) => option.toLowerCase() === slug);
  if (!name) notFound();
  return <Timeline category={name} />;
}
