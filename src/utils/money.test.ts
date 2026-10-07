import { describe, expect, it } from "vitest";
import { parsePrice, parseUserNumber } from "./money";

describe("parsePrice", () => {
  it("lê valores em reais", () => {
    expect(parsePrice("R$ 150")).toBe(150);
    expect(parsePrice("R$ 1.500")).toBe(1500);
    expect(parsePrice("R$ 1.500,50")).toBe(1500.5);
    expect(parsePrice("por R$ 90 à vista")).toBe(90);
  });

  it("ignora texto sem preço", () => {
    expect(parsePrice("combinar")).toBeUndefined();
    expect(parsePrice("")).toBeUndefined();
  });
});

describe("parseUserNumber", () => {
  it("aceita milhar brasileiro", () => {
    expect(parseUserNumber("1.500")).toBe(1500);
    expect(parseUserNumber("1500,50")).toBe(1500.5);
    expect(parseUserNumber("")).toBeUndefined();
  });
});
