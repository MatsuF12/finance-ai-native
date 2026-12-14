import type { InferResponseType } from "hono/client";
import type { createApiClient } from "@/infra/api-client";

type ApiClient = ReturnType<typeof createApiClient>;

export type DashboardBody = InferResponseType<ApiClient["dashboard"]["$get"], 200>;
export type CommitmentsBody = InferResponseType<ApiClient["commitments"]["$get"], 200>;
export type CommitmentItem = CommitmentsBody["items"][number];
export type ModalHorizon = "3m" | "all";
