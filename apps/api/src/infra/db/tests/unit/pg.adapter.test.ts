import { afterEach, describe, expect, it, vi } from "vitest";
import { createPgPool } from "@/infra/db/pg.adapter";

const CONNECTION_STRING = "postgres://usuario:senha-de-teste@db.exemplo.invalid:5432/postgres";

describe("pg pool: configuração de ociosidade e keepalive", () => {
  it("aplica idleTimeoutMillis e keepAlive", async () => {
    const pool = createPgPool(CONNECTION_STRING);

    expect(pool.options).toMatchObject({
      idleTimeoutMillis: 10_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
    });
    await pool.end();
  });
});

describe("pg pool: erro em conexão ociosa", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("tem handler de erro e não derruba o processo", async () => {
    const pool = createPgPool(CONNECTION_STRING);

    expect(pool.listenerCount("error")).toBeGreaterThan(0);
    expect(() => pool.emit("error", Object.assign(new Error("read ETIMEDOUT"), { code: "ETIMEDOUT" }))).not.toThrow();
    await pool.end();
  });

  it("loga só o código, sem a string de conexão", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const pool = createPgPool(CONNECTION_STRING);

    pool.emit("error", Object.assign(new Error(`falhou ${CONNECTION_STRING}`), { code: "ETIMEDOUT" }));

    expect(spy).toHaveBeenCalledTimes(1);
    const line = String(spy.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toEqual({ message: "postgres connection error", code: "ETIMEDOUT" });
    expect(line).not.toContain("senha-de-teste");
    await pool.end();
  });
});
