import type { KeywordScoreRule, PriceScoreRule } from "./types";

export const DEFAULT_KEYWORD_RULES: KeywordScoreRule[] = [
  { keyword: "defeito", score: 30, label: "Defeito" },
  { keyword: "defeituosa", score: 30, label: "Defeituosa" },
  { keyword: "defeituoso", score: 30, label: "Defeituoso" },
  { keyword: "não liga", score: 30, label: "Não liga" },
  { keyword: "sem vídeo", score: 25, label: "Sem vídeo" },
  { keyword: "para reparo", score: 20, label: "Para reparo" },
  { keyword: "para conserto", score: 20, label: "Para conserto" },
  { keyword: "para concerto", score: 20, label: "Para conserto" },
  { keyword: "placa mãe", score: 20, label: "Placa mãe" },
  { keyword: "gpu", score: 20, label: "GPU" },
  { keyword: "rtx", score: 15, label: "RTX" },
  { keyword: "gtx", score: 15, label: "GTX" },
  { keyword: "radeon", score: 15, label: "Radeon" },
  { keyword: "ryzen", score: 15, label: "Ryzen" },
  { keyword: "notebook", score: -70, label: "Notebook" },
  { keyword: "celular", score: -70, label: "Celular" },
  { keyword: "tv", score: -50, label: "TV" },
  { keyword: "monitor", score: -40, label: "Monitor" },
];

// Faixas aplicadas em ordem. Cada teto vale depois do teto anterior,
// para um preço médio de mercado poder substituir esta tabela depois.
export const PRICE_SCORE_RULES: PriceScoreRule[] = [
  { minInclusive: 0, maxInclusive: 100, score: 30, label: "Preço até R$ 100" },
  { minInclusive: 0, maxInclusive: 200, score: 25, label: "Preço abaixo de R$ 200" },
  { minInclusive: 0, maxInclusive: 300, score: 20, label: "Preço até R$ 300" },
  { minInclusive: 0, maxInclusive: 500, score: 10, label: "Preço até R$ 500" },
  { minInclusive: 0, maxInclusive: null, score: 0, label: "Preço acima de R$ 500" },
];
