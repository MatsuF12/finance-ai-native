import type { InferResponseType } from "hono/client";
import type { createApiClient } from "@/infra/api-client";

type ApiClient = ReturnType<typeof createApiClient>;

export type DashboardBody = InferResponseType<ApiClient["dashboard"]["$get"], 200>;
export type CommitmentsBody = InferResponseType<ApiClient["commitments"]["$get"], 200>;
export type CommitmentItem = CommitmentsBody["items"][number];
export type ModalHorizon = "3m" | "all";
export type SummaryItem = InferResponseType<ApiClient["summaries"]["$get"], 200>[number];
export type CardItem = InferResponseType<ApiClient["cards"]["$get"], 200>[number];
export type AccountItem = InferResponseType<ApiClient["accounts"]["$get"], 200>[number];
export type ImportBody = InferResponseType<ApiClient["imports"][":id"]["$get"], 200>;
export type ImportSummary = InferResponseType<ApiClient["imports"]["$get"], 200>[number];
export type ImportLine = ImportBody["lines"][number];
export type ImportBatchItem = InferResponseType<ApiClient["imports"]["batch"]["confirm"]["$post"], 200>[number];
