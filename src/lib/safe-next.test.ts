import { describe, expect, it } from "vitest";

import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps a plain in-app path", () => {
    expect(safeNext("/categorias?x=1")).toBe("/categorias?x=1");
  });

  it.each([
    ["missing", null],
    ["a full URL", "https://evil.example"],
    ["a protocol-relative URL", "//evil.example"],
    ["a backslash trick", "/\\evil.example"],
    ["a tab between the slashes", "/\t/evil.example"],
    ["a newline between the slashes", "/\n/evil.example"],
    ["a carriage return between the slashes", "/\r/evil.example"],
  ])("falls back to home for %s", (_label, value) => {
    expect(safeNext(value)).toBe("/");
  });
});
