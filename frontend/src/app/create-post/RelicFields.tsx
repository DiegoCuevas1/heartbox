import { RELIC_CATEGORIES } from "@/utils/categories";
import type { Post } from "@/app/types/post";

export default function RelicFields({
  post,
  category,
}: {
  post?: Post;
  category?: string;
}) {
  return (
    <>
      <label className="hb-label">
        Title
        <input
          required
          maxLength={200}
          pattern=".*\S.*"
          title="Enter a title"
          name="title"
          defaultValue={post?.title}
          placeholder="Give this memory a name"
          className="hb-input"
        />
      </label>
      <label className="hb-label">
        Description <span className="font-medium text-muted">(optional)</span>
        <textarea
          name="description"
          rows={5}
          defaultValue={post?.message}
          placeholder="Tell the story behind it…"
          className="hb-input block resize-y"
        />
      </label>
      <label className="hb-label">
        Occasion <span className="font-medium text-muted">(optional)</span>
        <select
          name="category"
          defaultValue={post?.categories?.[0]?.name ?? category ?? ""}
          className="hb-input"
        >
          <option value="">No occasion</option>
          {RELIC_CATEGORIES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
    </>
  );
}
