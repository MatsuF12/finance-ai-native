import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AssistantChat } from "@/domains/finance/components/assistant-chat";

describe("AssistantChat", () => {
  it("shows the message field and the send button", () => {
    const markup = renderToStaticMarkup(<AssistantChat token="session-token" />);

    expect(markup).toContain("Assistente");
    expect(markup).toContain("Mensagem");
    expect(markup).toContain("Enviar");
  });

  it("offers no import confirmation before the assistant answers", () => {
    const markup = renderToStaticMarkup(<AssistantChat token="session-token" />);

    expect(markup).not.toContain("Confirmar importação");
  });
});
