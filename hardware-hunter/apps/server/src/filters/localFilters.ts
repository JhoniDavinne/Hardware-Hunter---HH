import type { ExclusionMode, LocalFilters, RequiredMode } from "@shared/types";
import { matchedKeywords } from "../olx/normalizers/matchKeyword.ts";

export interface FilterDecision {
  keep: boolean;
  matchedKeywords: string[];
  matchedRequiredKeywords: string[];
  matchedExcludedKeywords: string[];
}

export function decideLocalFilters(text: string, filters: LocalFilters): FilterDecision {
  const desired = matchedKeywords(text, filters.keywords);
  const required = matchedKeywords(text, filters.requiredKeywords);
  const excluded = matchedKeywords(text, filters.excludedKeywords);
  const requiredOk = matchesRequired(filters.requiredKeywords, required, filters.requiredMode);
  const hidden = excluded.length > 0 && filters.exclusionMode === "hide";

  return {
    keep: requiredOk && !hidden,
    matchedKeywords: desired,
    matchedRequiredKeywords: required,
    matchedExcludedKeywords: excluded,
  };
}

export function matchesRequired(configured: string[], matched: string[], mode: RequiredMode): boolean {
  if (configured.length === 0) return true;
  if (mode === "ALL") return matched.length === configured.length;
  return matched.length > 0;
}

export function shouldPenalize(excluded: string[], mode: ExclusionMode): boolean {
  return mode === "penalize" && excluded.length > 0;
}
