import { readFile } from "node:fs/promises";
import { createUnpdfExtractSource } from "@/infra/extract";

// Uso: node --import tsx scripts/pdf-03-conferir-pdf.ts <arquivo.pdf>
// Lê o PDF só em memória. Imprime contagem e se a conferência fecha. Não grava nada.
const caminho = process.argv[2];
if (caminho === undefined) {
  console.error("uso: node --import tsx scripts/pdf-03-conferir-pdf.ts <arquivo.pdf>");
  process.exit(2);
}

const bytes = new Uint8Array(await readFile(caminho));
const resultado = await createUnpdfExtractSource().extract(bytes);

if (!resultado.ok) {
  console.log("lançamentos: 0");
  console.log("fecha: não");
  console.log(`código: ${resultado.error}`);
  process.exit(1);
}

const { rows, statementTotalCents } = resultado.value;
const soma = rows.reduce((total, row) => total + row.amountCents, 0);
const fecha = statementTotalCents !== null && soma === statementTotalCents;

console.log(`lançamentos: ${rows.length}`);
console.log(`fecha: ${fecha ? "sim" : "não"}`);
process.exit(fecha ? 0 : 1);
