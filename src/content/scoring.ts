import type { Ad } from "../domain/Ad";
import type { FilterSettings } from "../domain/FilterSettings";
import { describeScore, type ScoreResult } from "../domain/ScoreResult";
import { DEFAULT_KEYWORD_RULES, PRICE_SCORE_RULES } from "../rules/defaultRules";
import type { KeywordScoreRule, PriceScoreRule } from "../rules/types";
import { textContainsKeyword } from "../utils/matchKeyword";
import { normalizeText } from "../utils/normalizeText";

const OPPORTUNITY_WEIGHT = 25;
const DESIRED_WEIGHT = 15;
const FORBIDDEN_WEIGHT = -70;

let cachedRuleKey = "";
let cachedRules: KeywordScoreRule[] = [];

export function buildKeywordRules(settings: FilterSettings): KeywordScoreRule[] {
  const rules = [...DEFAULT_KEYWORD_RULES];
  const covered = new Set(rules.map((rule) => normalizeText(rule.keyword)));

  addDynamicRules(rules, covered, settings.opportunityKeywords, OPPORTUNITY_WEIGHT);
  addDynamicRules(rules, covered, settings.desiredKeywords, DESIRED_WEIGHT);
  addDynamicRules(rules, covered, settings.forbiddenKeywords, FORBIDDEN_WEIGHT);

  return rules;
}

function addDynamicRules(
  rules: KeywordScoreRule[],
  covered: Set<string>,
  keywords: string[],
  score: number,
): void {
  for (const keyword of keywords) {
    const normalized = normalizeText(keyword);
    if (!normalized || covered.has(normalized)) continue;
    covered.add(normalized);
    rules.push({ keyword, score, label: keyword.trim() });
  }
}

function rulesFor(settings: FilterSettings): KeywordScoreRule[] {
  const key = [
    settings.opportunityKeywords.join("\n"),
    settings.desiredKeywords.join("\n"),
    settings.forbiddenKeywords.join("\n"),
  ].join("\u0000");

  if (key === cachedRuleKey) return cachedRules;
  cachedRules = buildKeywordRules(settings);
  cachedRuleKey = key;
  return cachedRules;
}

export function matchPriceRule(price: number): PriceScoreRule | undefined {
  if (!Number.isFinite(price) || price < 0) return undefined;

  for (let index = 0; index < PRICE_SCORE_RULES.length; index += 1) {
    const rule = PRICE_SCORE_RULES[index];
    if (!rule) continue;
    const previousMax = index === 0 ? null : PRICE_SCORE_RULES[index - 1]?.maxInclusive ?? null;
    const abovePrevious = previousMax === null || price > previousMax;
    const belowMax = rule.maxInclusive === null || price <= rule.maxInclusive;
    if (abovePrevious && belowMax) return rule;
  }

  return undefined;
}

export function calculateScore(ad: Ad, settings: FilterSettings): ScoreResult {
  const text = normalizeText(`${ad.title}\n${ad.rawText}`);
  let keywordScore = 0;
  const positiveReasons: string[] = [];
  const negativeReasons: string[] = [];

  for (const rule of rulesFor(settings)) {
    if (!textContainsKeyword(text, rule.keyword)) continue;
    keywordScore += rule.score;
    if (rule.score === 0) continue;
    const line = formatReason(rule.score, rule.label ?? rule.keyword);
    if (rule.score > 0) positiveReasons.push(line);
    else negativeReasons.push(line);
  }

  const priceRule = ad.price === undefined ? undefined : matchPriceRule(ad.price);
  const priceScore = priceRule?.score ?? 0;
  if (priceRule && priceScore !== 0) {
    const line = formatReason(priceScore, priceRule.label);
    if (priceScore > 0) positiveReasons.push(line);
    else negativeReasons.push(line);
  }

  const score = keywordScore + priceScore;
  const description = describeScore(score);

  return {
    score,
    keywordScore,
    priceScore,
    positiveReasons,
    negativeReasons,
    label: description.label,
    shortLabel: description.shortLabel,
  };
}

function formatReason(score: number, label: string): string {
  const prefix = score > 0 ? `+${score}` : `${score}`;
  return `${prefix} ${label}`;
}
