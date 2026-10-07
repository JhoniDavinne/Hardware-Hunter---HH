import { describe, expect, it } from "vitest";
import type { Ad } from "../domain/Ad";
import type { FilterSettings } from "../domain/FilterSettings";
import { createDefaultSettings } from "../rules/presets";
import { filterAd } from "./filter";
import { calculateScore } from "./scoring";

const notebook: Ad = {
  title: "Notebook Lenovo com placa mãe defeituosa",
  price: 800,
  rawText: "Notebook Lenovo com placa mãe defeituosa",
};

describe("filterAd", () => {
  it("mantém o anúncio visível enquanto ocultar irrelevantes está desligado", () => {
    const settings = createDefaultSettings();
    const score = calculateScore(notebook, settings);
    expect(filterAd(notebook, settings, score).hide).toBe(false);
  });

  it("oculta palavra proibida, preço e score quando o filtro está ligado", () => {
    const settings: FilterSettings = {
      ...createDefaultSettings(),
      hideIrrelevant: true,
      minScore: 20,
      maxPrice: 500,
    };
    const score = calculateScore(notebook, settings);

    expect(score.score).toBeLessThan(settings.minScore);
    expect(filterAd(notebook, settings, score).hide).toBe(true);
  });

  it("não reprova anúncio sem preço no filtro de preço", () => {
    const settings: FilterSettings = {
      ...createDefaultSettings(),
      hideIrrelevant: true,
      minPrice: 100,
      maxPrice: 300,
      minScore: -100,
      desiredKeywords: ["fonte"],
      forbiddenKeywords: [],
    };
    const ad: Ad = { title: "Fonte 500W", rawText: "Fonte 500W para reparo" };
    const score = calculateScore(ad, settings);

    expect(filterAd(ad, settings, score).hide).toBe(false);
  });
});
