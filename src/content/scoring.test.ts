import { describe, expect, it } from "vitest";
import type { Ad } from "../domain/Ad";
import { createDefaultSettings } from "../rules/presets";
import { calculateScore } from "./scoring";

const settings = createDefaultSettings();

function ad(title: string, price?: number): Ad {
  return {
    title,
    rawText: price === undefined ? title : `${title} R$ ${price}`,
    ...(price !== undefined ? { price } : {}),
  };
}

describe("calculateScore", () => {
  it("penaliza notebook com placa mãe defeituosa", () => {
    const result = calculateScore(ad("Notebook Lenovo com placa mãe defeituosa", 800), settings);

    expect(result.score).toBe(-20);
    expect(result.priceScore).toBe(0);
    expect(result.negativeReasons).toContain("-70 Notebook");
    expect(result.positiveReasons).toContain("+30 Defeituosa");
    expect(result.positiveReasons).toContain("+20 Placa mãe");
    expect(result.shortLabel).toBe("Irrelevante");
  });

  it("pontua placa-mãe barata que não liga", () => {
    const result = calculateScore(ad("Placa-Mãe B550 NÃO LIGA", 90), settings);

    expect(result.keywordScore).toBe(50);
    expect(result.priceScore).toBe(30);
    expect(result.score).toBe(80);
    expect(result.positiveReasons).toContain("+30 Não liga");
    expect(result.positiveReasons).toContain("+20 Placa mãe");
    expect(result.positiveReasons).toContain("+30 Preço até R$ 100");
    expect(result.label).toBe("Excelente oportunidade");
  });

  it("soma defeito e a faixa de preço abaixo de R$ 200", () => {
    const result = calculateScore(ad("Gigabyte B550M Aorus Elite com defeito", 150), settings);

    expect(result.score).toBe(80);
    expect(result.positiveReasons).toContain("+30 Defeito");
    expect(result.positiveReasons).toContain("+25 com defeito");
    expect(result.positiveReasons).toContain("+25 Preço abaixo de R$ 200");
    expect(result.shortLabel).toBe("Excelente");
  });

  it("não trata televisão como a palavra curta tv", () => {
    const result = calculateScore(ad("Televisão Samsung 50"), settings);
    expect(result.negativeReasons).not.toContain("-50 TV");
  });
});
