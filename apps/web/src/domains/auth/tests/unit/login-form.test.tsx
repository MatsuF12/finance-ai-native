import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/domains/auth/components/login-form";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined, replace: () => undefined }),
}));

describe("LoginForm", () => {
  it("offers email and password sign-in, Google, and the forgot-password link", () => {
    const markup = renderToStaticMarkup(<LoginForm accessFailed={false} />);

    expect(markup).toContain('type="password"');
    expect(markup).toContain("Continuar com Google");
    expect(markup).toContain('href="/forgot-password"');
    expect(markup).not.toContain("Não foi possível concluir o acesso");
  });

  it("explains a failed access in pt-BR when the callback reports one", () => {
    const markup = renderToStaticMarkup(<LoginForm accessFailed />);

    expect(markup).toContain("Não foi possível concluir o acesso. Tente de novo.");
  });
});
