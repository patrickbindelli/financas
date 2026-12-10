import { APIError } from "better-auth/api";
import { DatabaseError } from "pg";
import { afterEach, describe, expect, it, vi } from "vitest";

import { signInFailure } from "./sign-in-failure";

afterEach(() => {
  vi.restoreAllMocks();
});

function silencedConsoleError() {
  return vi.spyOn(console, "error").mockImplementation(() => {});
}

describe("signInFailure", () => {
  it("reports wrong credentials as a sign-in failure, without logging", () => {
    const log = silencedConsoleError();
    const error = new APIError("UNAUTHORIZED", {
      message: "Invalid email or password",
      code: "INVALID_EMAIL_OR_PASSWORD",
    });

    expect(signInFailure(error)).toBe("E-mail ou senha incorretos");
    expect(log).not.toHaveBeenCalled();
  });

  it("asks the Partner to wait when sign-in is rate limited, without logging", () => {
    const log = silencedConsoleError();
    const error = new APIError("TOO_MANY_REQUESTS", { message: "Too many requests" });

    expect(signInFailure(error)).toBe(
      "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
    );
    expect(log).not.toHaveBeenCalled();
  });

  it("reports another refusal of the account the same way as wrong credentials", () => {
    const log = silencedConsoleError();
    const error = new APIError("FORBIDDEN", {
      message: "Email not verified",
      code: "EMAIL_NOT_VERIFIED",
    });

    expect(signInFailure(error)).toBe("E-mail ou senha incorretos");
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    [
      "the database refuses the query",
      new DatabaseError('relation "user" does not exist', 0, "error"),
    ],
    [
      "the database can't be reached",
      Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5432"), { code: "ECONNREFUSED" }),
    ],
    ["Better Auth fails on its side", new APIError("INTERNAL_SERVER_ERROR", { message: "boom" })],
    ["something else throws", new Error("boom")],
  ])("logs and reports an unexpected failure when %s", (_situation, error) => {
    const log = silencedConsoleError();

    expect(signInFailure(error)).toBe("Algo deu errado. Tente novamente.");
    expect(log).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith(expect.any(String), error);
  });
});
