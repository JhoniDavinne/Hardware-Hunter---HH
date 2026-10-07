import type { Ad } from "../domain/Ad";
import type { FilterSettings } from "../domain/FilterSettings";
import type { ScoreResult } from "../domain/ScoreResult";
import { textContainsKeyword } from "../utils/matchKeyword";
import { normalizeText } from "../utils/normalizeText";

export interface FilterResult {
  hide: boolean;
  reasons: string[];
}

export function filterAd(ad: Ad, settings: FilterSettings, score: ScoreResult): FilterResult {
  if (!settings.enabled || !settings.hideIrrelevant) {
    return { hide: false, reasons: [] };
  }

  const text = normalizeText(`${ad.title}\n${ad.rawText}`);
  const reasons: string[] = [];
  const forbidden = settings.forbiddenKeywords.find((keyword) => textContainsKeyword(text, keyword));

  if (forbidden) reasons.push(`Palavra proibida: ${forbidden}`);

  const desired = settings.desiredKeywords.filter((keyword) => normalizeText(keyword).length > 0);
  if (desired.length > 0 && !desired.some((keyword) => textContainsKeyword(text, keyword))) {
    reasons.push("Nenhuma palavra desejada");
  }

  if (settings.minPrice !== undefined && ad.price !== undefined && ad.price < settings.minPrice) {
    reasons.push("Abaixo do preço mínimo");
  }

  if (settings.maxPrice !== undefined && ad.price !== undefined && ad.price > settings.maxPrice) {
    reasons.push("Acima do preço máximo");
  }

  if (score.score < settings.minScore) {
    reasons.push("Score abaixo do mínimo");
  }

  return { hide: reasons.length > 0, reasons };
}
