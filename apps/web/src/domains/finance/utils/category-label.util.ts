export const CATEGORY_OPTIONS = ["food", "transport", "housing"] as const;

export type CategoryName = (typeof CATEGORY_OPTIONS)[number];

export function categoryLabel(category: string): string {
  switch (category) {
    case "food":
      return "Alimentação";
    case "transport":
      return "Transporte";
    case "housing":
      return "Moradia";
    default:
      return category;
  }
}
