export const CATEGORY_NAME_MAX_LENGTH = 40;

export function validateCategoryName(input: string): string | null {
  const name = input.trim();
  if (name.length === 0) return "Informe o nome da categoria.";
  if (name.length > CATEGORY_NAME_MAX_LENGTH) return `Use no máximo ${CATEGORY_NAME_MAX_LENGTH} caracteres.`;
  return null;
}
