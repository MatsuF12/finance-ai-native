import { callApi, createAccountFor, tokenFor, type TestApp } from "@/app/tests/support/test-app.support";

// A one-page PDF with a text layer, one line of text per entry. ASCII only, so byte lengths match.
export function buildStatementPdf(lines: readonly string[]): Uint8Array {
  const operators = lines.map((line, index) => `1 0 0 1 50 ${780 - index * 16} Tm (${escapeText(line)}) Tj`);
  const content = ["BT", "/F1 11 Tf", ...operators, "ET"].join("\n");
  return assemble([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ]);
}

// A PDF with no text operators, which is what a scanned statement looks like to a text extractor.
export function buildNoTextLayerPdf(): Uint8Array {
  return assemble([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>",
    "<< /Length 0 >>\nstream\n\nendstream",
  ]);
}

// accountId is the account the file is dropped on (FS-48). Without one, the upload goes to a new account of the user.
export async function uploadFile(
  testApp: TestApp,
  userId: string,
  bytes: Uint8Array,
  contentType: string,
  name = "extrato.pdf",
  accountId?: string,
) {
  const target = accountId ?? (await createAccountFor(testApp, userId, "Conta do extrato"));
  const form = new FormData();
  form.append("file", new File([bytes], name, { type: contentType }));
  form.append("account_id", target);
  return testApp.app.request("/imports", {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFor(userId)}` },
    body: form,
  });
}

export async function uploadStatement(testApp: TestApp, userId: string, lines: readonly string[], accountId?: string) {
  return uploadFile(testApp, userId, buildStatementPdf(lines), "application/pdf", "extrato.pdf", accountId);
}

// The batch confirmation is the only call that extracts staged uploads (FS-48).
export async function confirmBatch(testApp: TestApp, userId: string, importIds: string[]) {
  return callApi(testApp, userId, "POST", "/imports/batch/confirm", { import_ids: importIds });
}

// Uploads, then confirms the batch of that one file. Returns the import as the batch presents it.
export async function stageAndConfirm(testApp: TestApp, userId: string, lines: readonly string[], accountId?: string) {
  const uploaded = (await (await uploadStatement(testApp, userId, lines, accountId)).json()) as { id: string };
  const [entry] = (await (await confirmBatch(testApp, userId, [uploaded.id])).json()) as BatchedImport[];
  if (entry === undefined) throw new Error("batch confirmation returned no import");
  return entry;
}

export interface BatchedImport {
  id: string;
  status: string;
  statement_total: string | null;
  extraction_error: string | null;
  lines: {
    id: string;
    line_position: number;
    description: string;
    amount: string;
    flagged: boolean;
    reviewed: boolean;
  }[];
}

function escapeText(text: string): string {
  return text.replace(/[\\()]/g, (character) => `\\${character}`);
}

function assemble(objects: readonly string[]): Uint8Array {
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xrefOffset = body.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}
