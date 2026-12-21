import { callApi, createAccountFor, tokenFor, type TestApp } from "@/app/tests/support/test-app.support";

export function buildStatementPdf(lines: readonly string[]): Uint8Array {
  const operators = lines.map((line, index) => `1 0 0 1 50 ${780 - index * 16} Tm (${escapeText(line)}) Tj`);
  const content = ["BT", "/F1 11 Tf", ...operators, "ET"].join("\n");
  return assemble([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ]);
}

export function buildStatementPagesPdf(pages: readonly (readonly string[])[]): Uint8Array {
  const fontId = 3 + 2 * pages.length;
  const pageObjects = pages.flatMap((lines, index) => {
    const content = ["BT", "/F1 11 Tf", ...lines.map((line, row) => `1 0 0 1 50 ${780 - row * 16} Tm (${escapeText(line)}) Tj`), "ET"].join("\n");
    return [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + 2 * index} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ];
  });
  const kids = pages.map((_, index) => `${3 + 2 * index} 0 R`).join(" ");
  return assemble([
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`,
    ...pageObjects,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ]);
}

export function buildNoTextLayerPdf(): Uint8Array {
  return assemble([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>",
    "<< /Length 0 >>\nstream\n\nendstream",
  ]);
}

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

export async function confirmBatch(testApp: TestApp, userId: string, importIds: string[]) {
  return callApi(testApp, userId, "POST", "/imports/batch/confirm", { import_ids: importIds });
}

export interface FailedBatch {
  status: number;
  body: { error: string; results: { id: string; status: string; failure_code: string | null; message: string | null }[] };
}

export async function stageFailing(
  testApp: TestApp,
  userId: string,
  lines: readonly string[],
): Promise<FailedBatch> {
  const uploaded = (await (await uploadStatement(testApp, userId, lines)).json()) as { id: string };
  const response = await confirmBatch(testApp, userId, [uploaded.id]);
  return { status: response.status, body: (await response.json()) as FailedBatch["body"] };
}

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
  return text
    .replace(/[\\()]/g, (character) => `\\${character}`)
    .replace(/[^\x00-\x7f]/g, (character) => `\\${character.charCodeAt(0).toString(8).padStart(3, "0")}`);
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
