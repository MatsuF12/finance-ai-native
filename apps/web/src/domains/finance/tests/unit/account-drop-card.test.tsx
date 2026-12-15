import { Children, isValidElement, type DragEvent, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AccountDropCard, type DropAccount } from "@/domains/finance/components/account-drop-card";
import { ImportBatchBar } from "@/domains/finance/components/import-batch-bar";

interface Props {
  children?: ReactNode;
  onDrop?: (event: DragEvent<HTMLElement>) => void;
  onClick?: () => void;
}

const account: DropAccount = { id: "acc-1", name: "Itaú Black", institution: "Itaú" };

function findElement(node: ReactNode, type: string): ReactElement<Props> | null {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Props>(child)) continue;
    if (child.type === type) return child;
    const found = findElement(child.props.children, type);
    if (found !== null) return found;
  }
  return null;
}

function dropEvent(files: File[]): DragEvent<HTMLElement> {
  const fake = { preventDefault: () => undefined, dataTransfer: { files } };
  return fake as unknown as DragEvent<HTMLElement>;
}

function pdf(name: string): File {
  return new File(["%PDF-1.4"], name, { type: "application/pdf" });
}

describe("AccountDropCard", () => {
  it("a PDF dropped on an account card is uploaded with that card's account id, and the result is reported", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ id: "imp-1", status: "audit_pending" }, { status: 201 }),
    );
    vi.stubGlobal("fetch", fakeFetch);
    const onUploaded = vi.fn();
    const onAddAccount = vi.fn();
    try {
      const card = AccountDropCard({ account, token: "token-a", onAddAccount, onUploaded });

      findElement(card, "article")?.props.onDrop?.(dropEvent([pdf("fatura.pdf")]));

      await vi.waitFor(() => expect(onUploaded).toHaveBeenCalledOnce());
      const [url, init] = fakeFetch.mock.calls[0] ?? [];
      expect(String(url)).toContain("/imports");
      expect((init?.body as FormData).get("account_id")).toBe("acc-1");
      expect(onUploaded).toHaveBeenCalledWith({ ok: true, importId: "imp-1", status: "audit_pending" });
      expect(onAddAccount).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("FS-48 negative test: a file dropped on the empty new-bank card opens registration, not upload", () => {
    const fakeFetch = vi.fn();
    vi.stubGlobal("fetch", fakeFetch);
    const onUploaded = vi.fn();
    const onAddAccount = vi.fn();
    try {
      const card = AccountDropCard({ account: null, token: "token-a", onAddAccount, onUploaded });

      findElement(card, "article")?.props.onDrop?.(dropEvent([pdf("novo.pdf")]));

      expect(onAddAccount).toHaveBeenCalledOnce();
      expect(fakeFetch).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("the empty card offers the add button", () => {
    const markup = renderToStaticMarkup(
      <AccountDropCard account={null} token={null} onAddAccount={() => undefined} onUploaded={() => undefined} />,
    );

    expect(markup).toContain("Adicionar banco");
  });
});

describe("ImportBatchBar", () => {
  it("FS-48 negative test: the batch confirm is the only call that triggers extraction", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ id: "imp-1", status: "staged" }, { status: 201 }),
    );
    vi.stubGlobal("fetch", fakeFetch);
    try {
      const card = AccountDropCard({ account, token: "token-a", onAddAccount: vi.fn(), onUploaded: vi.fn() });
      findElement(card, "article")?.props.onDrop?.(dropEvent([pdf("fatura.pdf")]));
      await vi.waitFor(() => expect(fakeFetch).toHaveBeenCalledOnce());
      expect(String(fakeFetch.mock.calls[0]?.[0])).not.toContain("batch");

      const bar = ImportBatchBar({ importIds: ["imp-1"], token: "token-a", onConfirmed: vi.fn() });
      findElement(bar, "button")?.props.onClick?.();

      await vi.waitFor(() => expect(fakeFetch).toHaveBeenCalledTimes(2));
      expect(String(fakeFetch.mock.calls[1]?.[0])).toContain("/imports/batch/confirm");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("renders nothing when no file is queued", () => {
    const markup = renderToStaticMarkup(<ImportBatchBar importIds={[]} token={null} onConfirmed={() => undefined} />);

    expect(markup).toBe("");
  });
});
