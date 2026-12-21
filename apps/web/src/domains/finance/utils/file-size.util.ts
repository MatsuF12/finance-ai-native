const KB = 1024;
const MB = KB * KB;
const NUMBER = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function formatFileSize(bytes: number | null): string {
  if (bytes === null) return "-";
  if (bytes < MB) return `${NUMBER.format(Math.round(bytes / KB))} KB`;
  return `${NUMBER.format(bytes / MB)} MB`;
}
