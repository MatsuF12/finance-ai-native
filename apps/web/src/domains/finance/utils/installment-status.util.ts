export function installmentStatusLabel(status: "planned" | "paid" | "orphan"): string {
  switch (status) {
    case "planned":
      return "Planejada";
    case "paid":
      return "Paga";
    case "orphan":
      return "Órfã, confirmar";
  }
}
