import { CATEGORY_OPTIONS, categoryLabel } from "@/domains/finance/utils/category-label.util";

export function CategoryOptions() {
  return (
    <>
      {CATEGORY_OPTIONS.map((category) => (
        <option key={category} value={category}>
          {categoryLabel(category)}
        </option>
      ))}
    </>
  );
}
