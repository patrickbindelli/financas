import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthUnknownError,
} from "@supabase/supabase-js";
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
    const error = new AuthApiError("Invalid login credentials", 400, "invalid_credentials");

    expect(signInFailure(error)).toBe("E-mail ou senha incorretos");
    expect(log).not.toHaveBeenCalled();
  });

  it("reports an unconfirmed email the same way as wrong credentials", () => {
    const log = silencedConsoleError();
    const error = new AuthApiError("Email not confirmed", 400, "email_not_confirmed");

    expect(signInFailure(error)).toBe("E-mail ou senha incorretos");
    expect(log).not.toHaveBeenCalled();
  });

  it("asks the Partner to wait when sign-in is rate limited, without logging", () => {
    const log = silencedConsoleError();
    const error = new AuthApiError(
      "Request rate limit reached",
      429,
      "over_request_rate_limit",
    );

    expect(signInFailure(error)).toBe(
      "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
    );
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    ["the auth server is unreachable", new AuthRetryableFetchError("fetch failed", 0)],
    ["the auth server answers 503", new AuthRetryableFetchError("Service Unavailable", 503)],
    ["the response isn't JSON", new AuthUnknownError("Unexpected token <", new SyntaxError())],
    // 401 and 403 come from the API key or JWT layer, never from the account.
    ["the API key is rejected (401)", new AuthApiError("Invalid API key", 401, undefined)],
    ["the request is forbidden (403)", new AuthApiError("Forbidden", 403, undefined)],
    ["something else throws", new Error("boom")],
  ])("logs and reports an unexpected failure when %s", (_situation, error) => {
    const log = silencedConsoleError();

    expect(signInFailure(error)).toBe("Algo deu errado. Tente novamente.");
    expect(log).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith(expect.any(String), error);
  });
});
