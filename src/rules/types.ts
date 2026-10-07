export interface KeywordScoreRule {
  keyword: string;
  score: number;
  label?: string;
}

export interface PriceScoreRule {
  minInclusive: number;
  maxInclusive: number | null;
  score: number;
  label: string;
}
