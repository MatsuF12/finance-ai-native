import { beforeEach, describe, expect, it, vi } from "vitest";
import { useResetPassword } from "@/domains/auth/hooks/use-reset-password";
import { resetHookState, runHook } from "@/shared/tests/support/hook-harness";

const auth = vi.hoisted(() => ({ updateUser: vi.fn(), signOut: vi.fn() }));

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

describe("useResetPassword", () => {
  it("saves the new password and signs out, so the user logs in again with it", async () => {
    auth.updateUser.mockResolvedValue({ error: null });
    auth.signOut.mockResolvedValue({ error: null });

    await runHook(() => useResetPassword()).savePassword("senha1234");

    expect(auth.updateUser).toHaveBeenCalledWith({ password: "senha1234" });
    expect(auth.signOut).toHaveBeenCalledOnce();
    expect(runHook(() => useResetPassword()).done).toBe(true);
  });

  it("asks for a new link when the recovery session has expired, and signs nothing out", async () => {
    auth.updateUser.mockResolvedValue({ error: { name: "AuthSessionMissingError" } });

    await runHook(() => useResetPassword()).savePassword("senha1234");

    const state = runHook(() => useResetPassword());
    expect(state.message).toBe("Este link expirou. Solicite um novo.");
    expect(state.done).toBe(false);
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});
