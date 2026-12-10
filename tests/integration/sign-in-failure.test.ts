import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import * as schema from "@/db/schema";
import { createAuth } from "@/lib/auth/config";
import { signInThrottled } from "@/lib/auth/sign-in";

// Nothing listens on port 1, so every query fails as it would in an outage.
const pool = new Pool({ connectionString: "postgres://financas@127.0.0.1:1/financas" });
const db = drizzle(pool, { schema });
const auth = createAuth(db, {
  secret: "a-test-secret-that-is-at-least-32-characters",
  baseURL: "http://localhost:3000",
});

afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(() => pool.end());

describe("signing in while the database is unreachable", () => {
  it("logs it and reports an unexpected failure, not wrong credentials", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await signInThrottled(
      db,
      auth,
      { email: "ana@financas.test", password: "senha-de-teste" },
      new Headers(),
    );

    expect(result).toEqual({ ok: false, error: "Algo deu errado. Tente novamente." });
    expect(log).toHaveBeenCalledOnce();
  });
});
