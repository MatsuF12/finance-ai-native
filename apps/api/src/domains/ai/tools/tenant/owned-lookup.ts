import { z } from "zod";
import type { Db } from "@/infra/db";
import {
  createAccountRepository,
  createBudgetRepository,
  createCardRepository,
  createTransactionRepository,
} from "@/domains/finance";
import type { OwnershipLookup } from "@/domains/ai/tools/tenant/ownership.types";

export function createOwnedLookup(db: Db): OwnershipLookup {
  return async (resource, id, userId) => {
    if (resource === "category") return createBudgetRepository(db, userId).hasBudgetCategory(id);
    if (!uuidSchema.safeParse(id).success) return false;

    switch (resource) {
      case "card":
        return (await createCardRepository(db, userId).findById(id)) !== null;
      case "account":
        return (await createAccountRepository(db, userId).findById(id)) !== null;
      case "transaction":
        return (await createTransactionRepository(db, userId).findById(id)) !== null;
      case "budget":
        return (await createBudgetRepository(db, userId).listCategories()).some((category) => category.id === id);
    }
  };
}

const uuidSchema = z.uuid();
