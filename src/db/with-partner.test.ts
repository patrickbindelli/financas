import { afterEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn();
const redirect = vi.fn((path: string) => {
  // Next's redirect() never returns: it throws for the framework to catch.
  throw new Error(`NEXT_REDIRECT ${path}`);
});

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/auth/auth", () => ({ getAuth: () => ({ api: { getSession } }) }));
vi.mock("@/db/client", () => ({
  appDb: () => {
    throw new Error("the database was opened");
  },
}));

const { withPartner } = await import("./with-partner");

afterEach(() => {
  vi.clearAllMocks();
});

describe("withPartner", () => {
  it("sends a request with no session to sign-in without running anything", async () => {
    getSession.mockResolvedValue(null);
    const fn = vi.fn();

    await expect(withPartner(fn)).rejects.toThrow("NEXT_REDIRECT /entrar");
    expect(redirect).toHaveBeenCalledWith("/entrar");
    expect(fn).not.toHaveBeenCalled();
  });
});
