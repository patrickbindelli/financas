import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { signInFailure } from "@/lib/auth/sign-in-failure";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("signing in while the auth server is unreachable", () => {
  it("logs it and reports an unexpected failure, not wrong credentials", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    // Nothing listens on port 1, so the request fails as it would in an outage.
    const unreachable = createClient("http://127.0.0.1:1", "any-anon-key", {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await unreachable.auth.signInWithPassword({
      email: "ana@financas.test",
      password: "senha-de-teste",
    });

    expect(error).not.toBeNull();
    expect(signInFailure(error)).toBe("Algo deu errado. Tente novamente.");
    expect(log).toHaveBeenCalledWith(expect.any(String), error);
  });
});
