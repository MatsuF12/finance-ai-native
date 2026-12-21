import { z } from "zod";
import type { RagError } from "@/domains/rag/rag.types";
import type { Result } from "@/shared/types";

export interface ChunkOptions {
  maxChars: number;
  overlapChars: number;
}

export interface Chunk {
  index: number;
  text: string;
  start: number;
  end: number;
}

interface Segment {
  start: number;
  end: number;
}

const chunkOptionsSchema = z
  .object({
    maxChars: z.number().int().positive(),
    overlapChars: z.number().int().nonnegative(),
  })
  .refine((options) => options.overlapChars < options.maxChars);

export function chunkText(text: string, options: ChunkOptions): Result<Chunk[], RagError> {
  const parsed = chunkOptionsSchema.safeParse(options);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "invalid-chunk-options", message: "Opções de divisão de texto inválidas." },
    };
  }

  const { maxChars, overlapChars } = parsed.data;
  const segments = splitLines(text, maxChars);
  const chunks: Chunk[] = [];
  let first = 0;

  for (;;) {
    const head = segments[first];
    if (!head) break;

    let last = first;
    let end = head.end;
    for (let next = first + 1; next < segments.length; next++) {
      const candidate = segments[next];
      if (!candidate || candidate.end - head.start > maxChars) break;
      last = next;
      end = candidate.end;
    }

    const chunk = text.slice(head.start, end);
    if (chunk.trim() !== "") {
      chunks.push({ index: chunks.length, text: chunk, start: head.start, end });
    }

    if (last === segments.length - 1) break;
    first = nextFirstSegment(segments, first, last, end, overlapChars);
  }

  return { ok: true, value: chunks };
}

function splitLines(text: string, maxChars: number): Segment[] {
  const segments: Segment[] = [];
  let lineStart = 0;

  while (lineStart < text.length) {
    const newline = text.indexOf("\n", lineStart);
    const lineEnd = newline === -1 ? text.length : newline + 1;

    if (lineEnd - lineStart <= maxChars) {
      segments.push({ start: lineStart, end: lineEnd });
    } else {
      splitLongLine(text, lineStart, lineEnd, maxChars, segments);
    }
    lineStart = lineEnd;
  }

  return segments;
}

function splitLongLine(text: string, lineStart: number, lineEnd: number, maxChars: number, segments: Segment[]): void {
  let start = lineStart;
  while (lineEnd - start > maxChars) {
    const cut = whitespaceCut(text, start, start + maxChars);
    segments.push({ start, end: cut });
    start = cut;
  }
  segments.push({ start, end: lineEnd });
}

function whitespaceCut(text: string, start: number, limit: number): number {
  for (let position = limit; position > start; position--) {
    if (/\s/.test(text.charAt(position - 1))) return position;
  }
  return limit;
}

function nextFirstSegment(
  segments: Segment[],
  first: number,
  last: number,
  chunkEnd: number,
  overlapChars: number,
): number {
  let next = last + 1;
  while (next - 1 > first) {
    const previous = segments[next - 1];
    if (!previous || chunkEnd - previous.start > overlapChars) break;
    next--;
  }
  return next;
}
