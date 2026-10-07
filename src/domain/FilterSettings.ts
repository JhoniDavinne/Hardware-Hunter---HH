export interface FilterSettings {
  enabled: boolean;
  presetId: string;
  desiredKeywords: string[];
  opportunityKeywords: string[];
  forbiddenKeywords: string[];
  minPrice?: number;
  maxPrice?: number;
  minScore: number;
  hideIrrelevant: boolean;
  showScore: boolean;
  showReasons: boolean;
}
