import { describe, expect, it } from "vitest";
import { matchesPriceRange } from "./filterPrice";

describe("matchesPriceRange", () => {
  it("não filtra quando mínimo e máximo estão vazios", () => {
    expect(matchesPriceRange(120, null, null)).toBe(true);
    expect(matchesPriceRange(null, null, null)).toBe(true);
  });

  it("filtra só pelo mínimo quando o máximo está vazio", () => {
    expect(matchesPriceRange(100, 100, null)).toBe(true);
    expect(matchesPriceRange(99, 100, null)).toBe(false);
    expect(matchesPriceRange(null, 100, null)).toBe(false);
  });

  it("filtra só pelo máximo quando o mínimo está vazio", () => {
    expect(matchesPriceRange(500, null, 500)).toBe(true);
    expect(matchesPriceRange(501, null, 500)).toBe(false);
    expect(matchesPriceRange(null, null, 500)).toBe(false);
  });

  it("aplica os dois limites quando ambos estão preenchidos", () => {
    expect(matchesPriceRange(250, 100, 500)).toBe(true);
    expect(matchesPriceRange(100, 100, 500)).toBe(true);
    expect(matchesPriceRange(500, 100, 500)).toBe(true);
    expect(matchesPriceRange(99, 100, 500)).toBe(false);
    expect(matchesPriceRange(501, 100, 500)).toBe(false);
  });
});
