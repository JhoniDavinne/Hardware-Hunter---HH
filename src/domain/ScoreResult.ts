export interface ScoreResult {
  score: number;
  keywordScore: number;
  priceScore: number;
  positiveReasons: string[];
  negativeReasons: string[];
  label: string;
  shortLabel: string;
}

export function describeScore(score: number): { label: string; shortLabel: string } {
  if (score >= 80) return { label: "Excelente oportunidade", shortLabel: "Excelente" };
  if (score >= 60) return { label: "Boa oportunidade", shortLabel: "Boa" };
  if (score >= 40) return { label: "Interessante", shortLabel: "Interessante" };
  if (score >= 20) return { label: "Baixa prioridade", shortLabel: "Baixa" };
  return { label: "Irrelevante", shortLabel: "Irrelevante" };
}
