const KB = 1024;
const MB = KB * KB;
const NUMBER = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

// Null is an import uploaded before the size was stored. Below 1 MB the size is shown in KB.
export function formatFileSize(bytes: number | null): string {
  if (bytes === null) return "-";
  if (bytes < MB) return `${NUMBER.format(Math.round(bytes / KB))} KB`;
  return `${NUMBER.format(bytes / MB)} MB`;
}
