import { tokenFor, type TestApp } from "@/app/tests/support/test-app.support";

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

export async function uploadFile(
  testApp: TestApp,
  userId: string,
  bytes: Uint8Array,
  contentType: string,
  name = "extrato.pdf",
) {
  const form = new FormData();
  form.append("file", new File([bytes], name, { type: contentType }));
  return testApp.app.request("/imports", {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFor(userId)}` },
    body: form,
  });
}

export async function uploadStatement(testApp: TestApp, userId: string, lines: readonly string[]) {
  return uploadFile(testApp, userId, buildStatementPdf(lines), "application/pdf");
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
