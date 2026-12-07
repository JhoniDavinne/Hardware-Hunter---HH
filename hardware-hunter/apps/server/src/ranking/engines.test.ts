import { describe, expect, it } from "vitest";
import { dedupeByExternalId } from "./dedupe.ts";
import { calculateOpportunityScore } from "./scoreEngine.ts";
import { buildTags } from "./tagEngine.ts";

describe("tagEngine", () => {
  it("marca placa-mãe e defeito implícito", () => {
    expect(buildTags("Placa mãe Gigabyte B550 Aorus não liga")).toEqual(
      expect.arrayContaining(["PLACA-MAE", "B550", "AM4", "GIGABYTE", "DEFEITO", "NAO-LIGA"]),
    );
  });

  it("marca GPU RTX", () => {
    expect(buildTags("RTX 3070 apresentando artefatos")).toEqual(
      expect.arrayContaining(["GPU", "RTX", "RTX-3070", "NVIDIA", "ARTEFATO", "DEFEITO"]),
    );
  });
});

describe("scoreEngine", () => {
  it("explica os pontos de uma placa que não liga", () => {
    const result = calculateOpportunityScore({
      title: "Placa mãe B550 não liga",
      price: 180,
      subcategory: "pecas-de-hardware",
      desiredKeywords: [],
      excludedKeywords: [],
    });

    expect(result.components).toEqual(
      expect.arrayContaining([
        { rule: "nao-liga", points: 30, reason: "não liga" },
        { rule: "placa-mae", points: 10, reason: "placa mãe" },
        { rule: "preco", points: 12, reason: "preço interessante" },
      ]),
    );
    expect(result.total).toBeGreaterThanOrEqual(52);
  });
});

describe("dedupeByExternalId", () => {
  it("remove repetidos e conta as cópias", () => {
    const result = dedupeByExternalId([
      { externalId: "1", title: "a" },
      { externalId: "1", title: "b" },
      { externalId: "2", title: "c" },
    ]);
    expect(result.unique.map((item) => item.externalId)).toEqual(["1", "2"]);
    expect(result.duplicates).toBe(1);
  });
});
