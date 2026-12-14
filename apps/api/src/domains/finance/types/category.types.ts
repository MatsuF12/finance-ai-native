import { z } from "zod";

// PROVISIONAL (FS-17): the final category list is open. These three are the examples from the decision text.
const CATEGORY_NAMES = ["food", "transport", "housing"] as const;

export const categoryNameSchema = z.enum(CATEGORY_NAMES);
export type CategoryName = z.output<typeof categoryNameSchema>;
