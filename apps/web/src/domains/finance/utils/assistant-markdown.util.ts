import { createElement, type ReactNode } from "react";

type Block = { kind: "paragraph"; lines: string[] } | { kind: "list"; items: string[] };

const LIST_ITEM_PATTERN = /^\s*[*-]\s+(.*)$/;
const INLINE_PATTERN = /\*\*(\S(?:[^*\n]*\S)?)\*\*|\*(\S(?:[^*\n]*\S)?)\*/g;

export function renderAssistantMarkdown(text: string): ReactNode[] {
  return parseBlocks(text).map((block, index) => {
    if (block.kind === "list") {
      return createElement(
        "ul",
        { key: index, className: "list-disc space-y-1 pl-5" },
        ...block.items.map((item, itemIndex) => createElement("li", { key: itemIndex }, ...renderInline(item))),
      );
    }
    return createElement(
      "p",
      { key: index },
      ...block.lines.flatMap((line, lineIndex) =>
        lineIndex === 0 ? renderInline(line) : [createElement("br", { key: `br-${lineIndex}` }), ...renderInline(line)],
      ),
    );
  });
}

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let fresh = true;
  for (const line of text.split(/\r?\n/)) {
    const item = LIST_ITEM_PATTERN.exec(line)?.[1];
    const last = blocks.at(-1);
    if (item !== undefined) {
      if (!fresh && last?.kind === "list") last.items.push(item);
      else blocks.push({ kind: "list", items: [item] });
      fresh = false;
    } else if (line.trim() === "") {
      fresh = true;
    } else if (!fresh && last?.kind === "paragraph") {
      last.lines.push(line);
    } else {
      blocks.push({ kind: "paragraph", lines: [line] });
      fresh = false;
    }
  }
  return blocks;
}

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    const index = match.index;
    const [full, bold, italic] = match;
    if (index > cursor) nodes.push(text.slice(cursor, index));
    nodes.push(bold === undefined ? createElement("em", null, italic) : createElement("strong", null, bold));
    cursor = index + full.length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}
