import { useCallback, useEffect, useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { RemoteState } from "@/shared/types";
import type { TransactionItem, TransferItem, TransfersBody } from "@/domains/finance/types/finance-api.types";
import { bearer, readRemote } from "@/domains/finance/utils/remote-read.util";
import type { TransferEntry } from "@/domains/finance/utils/transfer-entry.util";

export type TransferOutcome = { ok: true } | { ok: false; message: string };
export type PairingOutcome = { ok: true; pairs: number } | { ok: false; message: string };

const LOAD_FAILURE = "Não foi possível carregar as transferências.";
const CLASSIFY_FAILURE = "Não foi possível classificar a transferência.";
const PAIRING_FAILURE = "Não foi possível procurar pares agora.";

function pairingMessageOf(pairs: number): string {
  if (pairs === 0) return "Nenhum par novo encontrado.";
  return pairs === 1 ? "1 par formado." : `${pairs} pares formados.`;
}

export function useTransfers(token: string | null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<RemoteState<TransferEntry[]>>({ status: "loading" });
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchTransferEntries(token).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [token, revision]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  async function classify(id: string, type: "internal" | "external") {
    const outcome = await classifyTransfer(id, type, token);
    setMessage(outcome.ok ? null : outcome.message);
    if (outcome.ok) reload();
  }

  async function runPairing() {
    const outcome = await runTransferPairing(token);
    setMessage(outcome.ok ? pairingMessageOf(outcome.pairs) : outcome.message);
    reload();
  }

  return { state, message, classify, runPairing };
}

export async function fetchTransferEntries(
  token: string | null,
  client = createApiClient(API_URL),
): Promise<RemoteState<TransferEntry[]>> {
  const transfers = await readRemote<TransfersBody>(token, LOAD_FAILURE, (accessToken) =>
    client.transfers.$get({}, { headers: bearer(accessToken) }),
  );
  if (transfers.status !== "ready") return transfers;
  const entries = await Promise.all(
    transfers.data.map(async (transfer) => ({ transfer, leg: await fetchPendingLeg(transfer, token, client) })),
  );
  return { status: "ready", data: entries };
}

async function fetchPendingLeg(
  transfer: TransferItem,
  token: string | null,
  client: ReturnType<typeof createApiClient>,
): Promise<TransactionItem | null> {
  if (transfer.status !== "pending") return null;
  const legId = transfer.outflow_transaction_id ?? transfer.inflow_transaction_id;
  if (legId === null) return null;
  const leg = await readRemote<TransactionItem>(token, LOAD_FAILURE, (accessToken) =>
    client.transactions[":id"].$get({ param: { id: legId } }, { headers: bearer(accessToken) }),
  );
  return leg.status === "ready" ? leg.data : null;
}

export async function classifyTransfer(
  id: string,
  type: "internal" | "external",
  token: string | null,
  client = createApiClient(API_URL),
): Promise<TransferOutcome> {
  if (token === null) return { ok: false, message: "Entre para classificar a transferência." };
  try {
    const response = await client.transfers[":id"].$patch(
      { param: { id }, json: { type } },
      { headers: bearer(token) },
    );
    if (!response.ok) return { ok: false, message: CLASSIFY_FAILURE };
    return { ok: true };
  } catch {
    return { ok: false, message: CLASSIFY_FAILURE };
  }
}

export async function runTransferPairing(
  token: string | null,
  client = createApiClient(API_URL),
): Promise<PairingOutcome> {
  if (token === null) return { ok: false, message: "Entre para procurar pares." };
  try {
    const response = await client.transfers.pairing.$post({}, { headers: bearer(token) });
    if (!response.ok) return { ok: false, message: PAIRING_FAILURE };
    const body = (await response.json()) as { pairs: number };
    return { ok: true, pairs: body.pairs };
  } catch {
    return { ok: false, message: PAIRING_FAILURE };
  }
}
