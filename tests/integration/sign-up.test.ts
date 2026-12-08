import { describe, expect, it } from "vitest";

import { anonymousClient } from "./clients";

describe("only the two Partners have accounts", () => {
  it("rejects a sign-up sent straight to the auth API", async () => {
    const email = `novo-${crypto.randomUUID()}@financas.test`;
    const { data, error } = await anonymousClient().auth.signUp({
      email,
      password: "uma-senha-qualquer",
    });
    expect(error?.code).toBe("signup_disabled");
    expect(data.user).toBeNull();
  });
});
