export type { OwnedResource, OwnershipLookup } from "@/domains/ai/tools/tenant/ownership.types";
export { assertOwned, type OwnershipCheck, type OwnershipResult } from "@/domains/ai/tools/tenant/ensure-owned";
export { createOwnedLookup } from "@/domains/ai/tools/tenant/owned-lookup";
export { guardToolInput, type OwnedReference } from "@/domains/ai/tools/tenant/guard-tool-input";
