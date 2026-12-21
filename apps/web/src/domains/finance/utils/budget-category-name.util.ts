export const CATEGORY_NAME_MAX_LENGTH = 40;

export function validateCategoryName(input: string): string | null {
  const length = input.trim().length;
  if (length === 0 || length > CATEGORY_NAME_MAX_LENGTH) return `Use de 1 a ${CATEGORY_NAME_MAX_LENGTH} caracteres.`;
  return null;
}
