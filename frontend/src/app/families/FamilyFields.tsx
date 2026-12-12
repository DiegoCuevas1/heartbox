import type { Family } from "@/app/types";
import PhotoField from "./PhotoField";

export default function FamilyFields({ family }: { family?: Family }) {
  return (
    <>
      <PhotoField
        name="family_picture"
        current={family?.family_picture}
        key={family?.family_picture}
      />
      <label className="hb-label">
        HeartBox name
        <input
          className="hb-input"
          name="family_name"
          defaultValue={family?.family_name}
          required
          pattern=".*\S.*"
          maxLength={250}
          placeholder="The Reyes family"
        />
      </label>
      <label className="hb-label">
        Description <span className="font-medium text-muted">(optional)</span>
        <textarea
          className="hb-input"
          name="family_description"
          rows={3}
          defaultValue={family?.family_description}
          maxLength={500}
          placeholder="What would you like to remember together?"
        />
      </label>
    </>
  );
}
