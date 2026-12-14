export function categoryLabel(category: "food" | "transport" | "housing"): string {
  switch (category) {
    case "food":
      return "Alimentação";
    case "transport":
      return "Transporte";
    case "housing":
      return "Moradia";
  }
}
