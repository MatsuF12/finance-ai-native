import type { DragEvent } from "react";
import type { InferRequestType } from "hono/client";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";

// The API build types File as Node's buffer.File. The browser File is the same upload at runtime.
type UploadFile = InferRequestType<ReturnType<typeof createApiClient>["imports"]["$post"]>["form"]["file"];

export interface DropAccount {
  id: string;
  name: string;
  institution: string;
}

export type UploadOutcome = { ok: true; importId: string; status: string } | { ok: false; message: string };

interface AccountDropCardProps {
  // Null is the empty card for a bank that is not registered yet.
  account: DropAccount | null;
  token: string | null;
  onAddAccount: () => void;
  onUploaded: (outcome: UploadOutcome) => void;
}

// A PDF dropped on an account card is only uploaded to that account (FS-48). Extraction waits for the batch confirmation.
export function AccountDropCard({ account, token, onAddAccount, onUploaded }: AccountDropCardProps) {
  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (account === null) {
      onAddAccount();
      return;
    }
    for (const file of Array.from(event.dataTransfer.files)) {
      void uploadToAccount(file, account.id, token).then(onUploaded);
    }
  }

  return (
    <article
      aria-label={account?.name ?? "Novo banco"}
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
    >
      <h3>{account?.name ?? "Novo banco"}</h3>
      {account === null ? (
        <button type="button" onClick={onAddAccount}>
          Adicionar banco
        </button>
      ) : (
        <p>{account.institution}</p>
      )}
    </article>
  );
}

// Without a session the API is not called at all, the same rule as the other reads.
export async function uploadToAccount(
  file: File,
  accountId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<UploadOutcome> {
  if (token === null) return { ok: false, message: "Entre para enviar o extrato." };
  try {
    const response = await client.imports.$post(
      { form: { file: file as unknown as UploadFile, account_id: accountId } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: "Não foi possível enviar o extrato." };
    const body = (await response.json()) as { id: string; status: string };
    return { ok: true, importId: body.id, status: body.status };
  } catch {
    return { ok: false, message: "Não foi possível enviar o extrato." };
  }
}
