import { describe, expect, it } from "vitest";

import { anonymousClient, signedInClient } from "./clients";

/** The seed user who has an account but is not a Partner. */
const STRANGER_ID = "00000000-0000-4000-8000-0000000000ff";

describe("data is protected at the source", () => {
  it("lets a signed-in Partner read the Partners", async () => {
    const partner = await signedInClient("partnerA");
    const { data, error } = await partner
      .from("partners")
      .select("display_name")
      .order("display_name");
    expect(error).toBeNull();
    expect(data).toEqual([{ display_name: "Ana" }, { display_name: "Bruno" }]);
  });

  it("shows an anonymous request nothing", async () => {
    const { data } = await anonymousClient().from("partners").select("*");
    expect(data ?? []).toEqual([]);
  });

  it("shows a signed-in non-Partner nothing", async () => {
    const stranger = await signedInClient("stranger");
    const { data } = await stranger.from("partners").select("*");
    expect(data ?? []).toEqual([]);
  });

  it.each(["anonymous", "stranger", "partnerA"] as const)(
    "refuses to let %s make the stranger a Partner",
    async (who) => {
      const client =
        who === "anonymous" ? anonymousClient() : await signedInClient(who);
      const { error } = await client
        .from("partners")
        .insert({ user_id: STRANGER_ID, display_name: "Intruso" });
      // 42501: insufficient privilege / row-level security violation.
      expect(error?.code).toBe("42501");
    },
  );
});
