import type { ScoreComponent, ScoreResult } from "@shared/types";
import { textContainsKeyword } from "../olx/normalizers/matchKeyword.ts";
import { normalizeText } from "../olx/normalizers/normalizeText.ts";
import { CATEGORY_SCORE, EXCLUSION_PENALTY, SCORE_RULES } from "./scoreRules.ts";

export interface ScoreInput {
  title: string;
  rawText?: string;
  price: number | null;
  subcategory?: string;
  publishedAt?: string | null;
  desiredKeywords: string[];
  excludedKeywords: string[];
}

export function calculateOpportunityScore(input: ScoreInput): ScoreResult {
  const text = `${input.title}\n${input.rawText ?? ""}`;
  const components: ScoreComponent[] = [];
  const covered = new Set<string>();

  for (const rule of SCORE_RULES) {
    if (!rule.keywords.some((keyword) => textContainsKeyword(text, keyword))) continue;
    components.push({ rule: rule.id, points: rule.points, reason: rule.reason });
    for (const keyword of rule.keywords) covered.add(normalizeText(keyword));
  }

  if (input.subcategory && CATEGORY_SCORE[input.subcategory]) {
    const category = CATEGORY_SCORE[input.subcategory];
    if (category) components.push({ rule: `categoria:${input.subcategory}`, points: category.points, reason: category.reason });
  }

  for (const keyword of input.desiredKeywords) {
    const normalized = normalizeText(keyword);
    if (!normalized || covered.has(normalized) || !textContainsKeyword(text, keyword)) continue;
    covered.add(normalized);
    components.push({ rule: `keyword:${normalized}`, points: 8, reason: keyword });
  }

  if (input.price != null && input.price <= 300) {
    components.push({ rule: "preco", points: 12, reason: "preço interessante" });
  } else if (input.price != null && input.price <= 800) {
    components.push({ rule: "preco", points: 6, reason: "preço moderado" });
  }

  if (isRecent(input.publishedAt)) {
    components.push({ rule: "recente", points: 10, reason: "anúncio recente" });
  }

  for (const keyword of input.excludedKeywords) {
    if (!textContainsKeyword(text, keyword)) continue;
    components.push({ rule: `exclusao:${normalizeText(keyword)}`, points: EXCLUSION_PENALTY, reason: keyword });
  }

  const total = components.reduce((sum, component) => sum + component.points, 0);
  return { total, components };
}

function isRecent(publishedAt?: string | null): boolean {
  if (!publishedAt) return false;
  const time = Date.parse(publishedAt);
  if (!Number.isFinite(time)) return false;
  return Date.now() - time < 2 * 24 * 60 * 60 * 1000;
}
