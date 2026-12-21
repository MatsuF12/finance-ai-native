export type OwnedResource = "card" | "account" | "category" | "transaction" | "budget";

export type OwnershipLookup = (resource: OwnedResource, id: string, userId: string) => Promise<boolean>;
