import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSignIn } from "@/domains/auth/hooks/use-sign-in";
import { resetHookState, runHook } from "@/shared/tests/support/hook-harness";

const auth = vi.hoisted(() => ({ signInWithPassword: vi.fn(), signInWithOAuth: vi.fn() }));

vi.mock("@/infra/supabase", () => ({
  createSupabaseBrowserClient: () => ({ auth }),
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  const harness = await import("@/shared/tests/support/hook-harness");
  return { ...actual, useState: harness.fakeUseState };
});

beforeEach(() => {
  resetHookState();
  vi.clearAllMocks();
});

describe("useSignIn", () => {
  it("signs in with the trimmed email and keeps the pending state until the navigation replaces the screen", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    const onSignedIn = vi.fn();

    await runHook(() => useSignIn(onSignedIn)).signInWithPassword(" ana@mail.com ", "senha1234");

    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "ana@mail.com", password: "senha1234" });
    expect(onSignedIn).toHaveBeenCalledOnce();
    expect(runHook(() => useSignIn(onSignedIn)).pending).toBe(true);
  });

  it("reports a wrong password in pt-BR and stops the pending state", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials", status: 400 } });
    const onSignedIn = vi.fn();

    await runHook(() => useSignIn(onSignedIn)).signInWithPassword("ana@mail.com", "errada");

    const state = runHook(() => useSignIn(onSignedIn));
    expect(state.message).toBe("Email ou senha incorretos.");
    expect(state.pending).toBe(false);
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it("starts Google sign-in back to the callback on the current origin", async () => {
    vi.stubGlobal("window", { location: { origin: "https://financial.matsuf.dev" } });
    auth.signInWithOAuth.mockResolvedValue({ error: null });
    try {
      await runHook(() => useSignIn(vi.fn())).signInWithGoogle();

      expect(auth.signInWithOAuth).toHaveBeenCalledWith({
        provider: "google",
        options: { redirectTo: "https://financial.matsuf.dev/auth/callback" },
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
