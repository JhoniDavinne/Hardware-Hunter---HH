import { describe, expect, it } from "vitest";
import { parsePrice } from "./parsePrice.ts";

describe("parsePrice", () => {
  it("lê reais, milhar e número puro", () => {
    expect(parsePrice("R$ 150")).toBe(150);
    expect(parsePrice("R$ 1.500,50")).toBe(1500.5);
    expect(parsePrice(250)).toBe(250);
    expect(parsePrice("combinar")).toBeNull();
  });
});
