import { describe, expect, it } from "vitest";
import type { LocalFilters } from "@shared/types";
import { decideLocalFilters, matchesRequired } from "./localFilters.ts";

const filters: LocalFilters = {
  keywords: ["defeito"],
  requiredKeywords: ["placa mãe", "b550"],
  requiredMode: "ANY",
  excludedKeywords: ["notebook"],
  exclusionMode: "hide",
  minimumScore: 0,
};

describe("filtros locais", () => {
  it("exige qualquer palavra no modo ANY", () => {
    expect(matchesRequired(["placa mãe", "b550"], ["b550"], "ANY")).toBe(true);
    expect(matchesRequired(["placa mãe", "b550"], [], "ANY")).toBe(false);
  });

  it("exige todas as palavras no modo ALL", () => {
    expect(matchesRequired(["placa mãe", "b550"], ["placa mãe", "b550"], "ALL")).toBe(true);
    expect(matchesRequired(["placa mãe", "b550"], ["placa mãe"], "ALL")).toBe(false);
  });

  it("oculta exclusão e marca palavras desejadas", () => {
    const hidden = decideLocalFilters("Notebook com placa mãe", filters);
    expect(hidden.keep).toBe(false);
    expect(hidden.matchedExcludedKeywords).toContain("notebook");

    const kept = decideLocalFilters("Placa-mãe B550 com defeito", filters);
    expect(kept.keep).toBe(true);
    expect(kept.matchedKeywords).toContain("defeito");
    expect(kept.matchedRequiredKeywords).toEqual(expect.arrayContaining(["placa mãe", "b550"]));
  });
});
