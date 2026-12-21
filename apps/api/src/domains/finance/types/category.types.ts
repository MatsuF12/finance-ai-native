import { z } from "zod";

const CATEGORY_NAMES = ["food", "transport", "housing"] as const;

export const categoryNameSchema = z.enum(CATEGORY_NAMES);
export type CategoryName = z.output<typeof categoryNameSchema>;
