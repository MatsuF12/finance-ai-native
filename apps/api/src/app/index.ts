import { Hono, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type { Container } from "@/app/container";
import { createRequestTrace, REQUEST_ID_HEADER } from "@/app/middleware/request-trace.middleware";
import { createAccountsRoute } from "@/app/routes/accounts.route";
import { createAssistantRoute } from "@/app/routes/assistant.route";
import { createBudgetRoute } from "@/app/routes/budget.route";
import { createCardsRoute } from "@/app/routes/cards.route";
import { createCommitmentsRoute } from "@/app/routes/commitments.route";
import { createDashboardRoute } from "@/app/routes/dashboard.route";
import { createImportsRoute } from "@/app/routes/imports.route";
import { createInstallmentsRoute } from "@/app/routes/installments.route";
import { createTransactionsRoute } from "@/app/routes/transactions.route";
import { createSummaryRoute } from "@/app/routes/summary.route";
import { createTransfersRoute } from "@/app/routes/transfers.route";
import { createBanksRoute, MAX_PDF_UPLOAD_BYTES } from "@/domains/finance";

export { createContainer, type Container } from "@/app/container";
export { loadConfig, type Config } from "@/app/env.config";

const JSON_BODY_LIMIT_BYTES = 256 * 1024;
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

export function createApp(container: Container) {
  const traceHeaders = container.perf.enabled ? [REQUEST_ID_HEADER] : [];
  return new Hono()
    .use("*", createRequestTrace(container.perf, container.webOrigin))
    .use(
      "*",
      secureHeaders({
        contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
        crossOriginResourcePolicy: "same-site",
        referrerPolicy: "no-referrer",
        xFrameOptions: "DENY",
      }),
    )
    .use("*", noStore)
    .use(
      "*",
      cors({
        origin: container.webOrigin ? [container.webOrigin] : [],
        allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowHeaders: ["Authorization", "Content-Type", "Idempotency-Key", ...traceHeaders],
        exposeHeaders: traceHeaders,
        maxAge: 600,
      }),
    )
    .use("*", limitBody)
    .get("/health", (c) => c.json({ status: "ok" }))
    .route("/accounts", createAccountsRoute(container))
    .route("/banks", createBanksRoute(container))
    .route("/cards", createCardsRoute(container))
    .route("/transactions", createTransactionsRoute(container))
    .route("/transfers", createTransfersRoute(container))
    .route("/imports", createImportsRoute(container))
    .route("/dashboard", createDashboardRoute(container))
    .route("/budget", createBudgetRoute(container))
    .route("/installments", createInstallmentsRoute(container))
    .route("/commitments", createCommitmentsRoute(container))
    .route("/summaries", createSummaryRoute(container))
    .route("/assistant", createAssistantRoute(container));
}

export type AppType = ReturnType<typeof createApp>;

const noStore: MiddlewareHandler = async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
};

const jsonLimit = bodyLimit({
  maxSize: JSON_BODY_LIMIT_BYTES,
  onError: (c) => c.json({ error: "payload-too-large" }, 413),
});
const uploadLimit = bodyLimit({
  maxSize: MAX_PDF_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES,
  onError: (c) => c.json({ error: "file-too-large" }, 413),
});

const limitBody: MiddlewareHandler = (c, next) => {
  const isUpload = c.req.method === "POST" && c.req.path === "/imports";
  return isUpload ? uploadLimit(c, next) : jsonLimit(c, next);
};
