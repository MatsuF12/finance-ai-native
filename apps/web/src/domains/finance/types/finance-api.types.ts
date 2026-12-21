import type { InferRequestType, InferResponseType } from "hono/client";
import type { createApiClient } from "@/infra/api-client";

type ApiClient = ReturnType<typeof createApiClient>;

export type DashboardBody = InferResponseType<ApiClient["dashboard"]["$get"], 200>;
export type DashboardCategory = DashboardBody["categories"][number];
export type DashboardTransaction = DashboardBody["transactions"][number];
export type BudgetBody = InferResponseType<ApiClient["budget"]["$get"], 200>;
export type BudgetCategory = BudgetBody["categories"][number];
export type BudgetOverviewBody = InferResponseType<ApiClient["budget"]["overview"]["$get"], 200>;
export type ReserveMovementsBody = InferResponseType<ApiClient["budget"]["reserve"]["movements"]["$get"], 200>;
export type ReserveMovementItem = ReserveMovementsBody["movements"][number];
export type AccountDetail = InferResponseType<ApiClient["accounts"][":id"]["$get"], 200>;
export type AccountProjection = InferResponseType<ApiClient["accounts"][":id"]["projection"]["$get"], 200>;
export type AccountBody = InferRequestType<ApiClient["accounts"][":id"]["$patch"]>["json"];
export type NewAccountBody = InferRequestType<ApiClient["accounts"]["$post"]>["json"];
export type CardDetail = InferResponseType<ApiClient["cards"][":id"]["$get"], 200>;
export type CardBody = InferRequestType<ApiClient["cards"]["$post"]>["json"];
export type CardPatchBody = InferRequestType<ApiClient["cards"][":id"]["$patch"]>["json"];
export type CardStatement = InferResponseType<ApiClient["cards"][":id"]["statements"]["$get"], 200>[number];
export type CardStatementDetail = InferResponseType<
  ApiClient["cards"][":id"]["statements"][":periodStart"]["$get"],
  200
>;
export type CardPurchase = CardStatementDetail["purchases"][number];
export type InstallmentGroup = InferResponseType<ApiClient["cards"][":id"]["installments"]["$get"], 200>[number];
export type InstallmentPlanBody = InferRequestType<ApiClient["installments"]["$post"]>["json"];
export type TransactionsBody = InferResponseType<ApiClient["transactions"]["$get"], 200>;
export type AccountMovementsBody = InferResponseType<ApiClient["accounts"][":id"]["movements"]["$get"], 200>;
export type AccountMovementItem = AccountMovementsBody["movements"][number];
export type TransactionItem = TransactionsBody["transactions"][number];
export type NewTransactionBody = InferRequestType<ApiClient["transactions"]["$post"]>["json"];
export type CommitmentsBody = InferResponseType<ApiClient["commitments"]["$get"], 200>;
export type CommitmentItem = CommitmentsBody["items"][number];
export type ModalHorizon = "3m" | "all";
export type SummaryItem = InferResponseType<ApiClient["summaries"]["$get"], 200>[number];
export type CardItem = InferResponseType<ApiClient["cards"]["$get"], 200>[number];
export type AccountItem = InferResponseType<ApiClient["accounts"]["$get"], 200>[number];
export type ImportBody = InferResponseType<ApiClient["imports"][":id"]["$get"], 200>;
export type ImportSummary = InferResponseType<ApiClient["imports"]["$get"], 200>[number];
export type ImportStatus = ImportSummary["status"];
export type ImportLine = ImportBody["lines"][number];
export type ImportBatchItem = InferResponseType<ApiClient["imports"]["batch"]["confirm"]["$post"], 200>[number];
export type TransfersBody = InferResponseType<ApiClient["transfers"]["$get"], 200>;
export type TransferItem = TransfersBody[number];
