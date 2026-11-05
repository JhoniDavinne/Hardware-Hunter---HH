import type { RunMetrics, SearchProgress, SearchRequest } from "@shared/types";
import { decideLocalFilters } from "../../../server/src/filters/localFilters";
import { matchesSelectedCategories, selectedCategorySlugs, subcategoryFromAdUrl } from "../../../server/src/olx/config/categories";
import { resolveLocation } from "../../../server/src/olx/config/locations";
import { DEFAULT_OLX_POLICY } from "../../../server/src/olx/config/policy";
import type { ParsedAd } from "../../../server/src/olx/parser/types";
import { buildSearchUrls } from "../../../server/src/olx/url-builder/buildSearchUrls";
import { dedupeByExternalId } from "../../../server/src/ranking/dedupe";
import { calculateOpportunityScore } from "../../../server/src/ranking/scoreEngine";
import { buildTags } from "../../../server/src/ranking/tagEngine";
import { delay } from "../../../server/src/utils/guards";
import {
  finishRun,
  getRunStatus,
  linkRunAd,
  listTagRules,
  updateRunProgress,
  upsertAdvertisement,
} from "../db/store";
import { accessHeader, forgetAccess } from "../lib/access";

const REFUSED = "A OLX recusou a requisição.";

interface Counters {
  collected: number;
  newAds: number;
  duplicates: number;
  errors: number;
  highScore: number;
  pagesCompleted: number;
  rawAds: number;
  uniqueAds: number;
}

export async function executeSearch(id: number, request: SearchRequest): Promise<void> {
  const started = Date.now();
  const selectedSlugs = selectedCategorySlugs(request.categories);
  const location = resolveLocation(request.location);
  const rules = await listTagRules();
  const seen = new Set<string>();
  const counters: Counters = {
    collected: 0,
    newAds: 0,
    duplicates: 0,
    errors: 0,
    highScore: 0,
    pagesCompleted: 0,
    rawAds: 0,
    uniqueAds: 0,
  };
  const progress: SearchProgress = {
    currentCategory: "informatica",
    currentPage: 0,
    totalPages: 0,
    targetCount: request.resultLimit,
    adsCollected: 0,
    newAds: 0,
    duplicates: 0,
    errors: 0,
    urls: [],
    message: buildSearchUrls(request, 1).notice ?? null,
  };
  let terminal: string | null = null;

  let page = 1;
  let previousSignature = "";
  let emptyStreak = 0;
  let errorStreak = 0;

  while (counters.collected < request.resultLimit) {
    if ((await getRunStatus(id)) !== "running") return;
    const url = buildSearchUrls(request, page).urls[0];
    if (!url) break;
    progress.currentCategory = "informatica";
    progress.currentPage = page;
    progress.urls = [...progress.urls, url].slice(-20);

    let listingEnded = false;
    try {
      const parsed = await fetchListing(url);
      if (parsed.warning) progress.message = parsed.warning;
      counters.rawAds += parsed.ads.length;
      const signature = parsed.ads.map((ad) => ad.externalId).join("|");
      if (parsed.ads.length === 0) emptyStreak += 1;
      else emptyStreak = 0;
      if ((signature && signature === previousSignature) || emptyStreak >= 2) {
        listingEnded = true;
      } else {
        previousSignature = signature;
        errorStreak = 0;
        const pageUnique = dedupeByExternalId(parsed.ads);
        counters.duplicates += pageUnique.duplicates;
        for (const ad of pageUnique.unique) {
          if (seen.has(ad.externalId)) {
            counters.duplicates += 1;
            continue;
          }
          seen.add(ad.externalId);
          counters.uniqueAds += 1;
          if (counters.collected >= request.resultLimit) break;
          await keepAd(id, ad, request, selectedSlugs, location?.state ?? null, counters, rules);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao ler uma página.";
      if (message === REFUSED || message === "Senha incorreta." || message === "ACCESS_CODE não configurado.") {
        terminal = message;
        listingEnded = true;
      } else {
        counters.errors += 1;
        errorStreak += 1;
        progress.message = message;
        if (errorStreak >= 3) listingEnded = true;
      }
    }

    counters.pagesCompleted += 1;
    publish(progress, counters);
    await updateRunProgress(id, progress);
    if (listingEnded || counters.collected >= request.resultLimit) break;
    page += 1;
    await delay(DEFAULT_OLX_POLICY.requestDelayMs);
  }

  if ((await getRunStatus(id)) !== "running") return;
  if (terminal) {
    await finishRun(id, "failed", null, terminal);
    return;
  }

  const metrics: RunMetrics = {
    durationMs: Date.now() - started,
    pagesRequested: counters.pagesCompleted,
    pagesCompleted: counters.pagesCompleted,
    rawAds: counters.rawAds,
    duplicates: counters.duplicates,
    uniqueAds: counters.uniqueAds,
    afterFilters: counters.collected,
    newAds: counters.newAds,
    highScore: counters.highScore,
  };
  await finishRun(id, "finished", metrics, counters.collected === 0 ? progress.message : null);
}

async function keepAd(
  runId: number,
  ad: ParsedAd,
  request: SearchRequest,
  selectedSlugs: string[],
  fallbackState: string | null,
  counters: Counters,
  rules: Awaited<ReturnType<typeof listTagRules>>,
): Promise<void> {
  if (!matchesSelectedCategories(ad.url, selectedSlugs)) return;

  const subcategory = subcategoryFromAdUrl(ad.url);
  const text = `${ad.title}\n${ad.rawText ?? ""}`;
  const decision = decideLocalFilters(text, request.filters);
  if (!decision.keep) return;

  const score = calculateOpportunityScore({
    title: ad.title,
    ...(ad.rawText ? { rawText: ad.rawText } : {}),
    price: ad.price,
    ...(subcategory ? { subcategory } : {}),
    publishedAt: ad.publishedAt,
    desiredKeywords: request.filters.keywords,
    excludedKeywords: request.filters.exclusionMode === "penalize" ? decision.matchedExcludedKeywords : [],
  });
  if (score.total < request.filters.minimumScore) return;

  const saved = await upsertAdvertisement({
    externalId: ad.externalId,
    title: ad.title,
    price: ad.price,
    url: ad.url,
    imageUrl: ad.imageUrl,
    category: "informatica",
    ...(subcategory ? { subcategory } : {}),
    ...(ad.city ? { city: ad.city } : {}),
    ...(ad.neighbourhood ? { neighbourhood: ad.neighbourhood } : {}),
    ...(ad.state || fallbackState ? { state: ad.state || fallbackState || undefined } : {}),
    ...(ad.advertiserType ? { advertiserType: ad.advertiserType } : {}),
    publishedAt: ad.publishedAt,
    ...(ad.rawText ? { rawText: ad.rawText } : {}),
    score: score.total,
    scoreBreakdown: score,
    tags: buildTags(ad.title, ad.rawText, rules),
    matchedKeywords: decision.matchedKeywords,
    matchedRequiredKeywords: decision.matchedRequiredKeywords,
    matchedExcludedKeywords: decision.matchedExcludedKeywords,
  });
  await linkRunAd(runId, saved.id, saved.seenStatus, score.total);
  counters.collected += 1;
  if (saved.seenStatus !== "seen") counters.newAds += 1;
  if (score.total >= 80) counters.highScore += 1;
}

function publish(progress: SearchProgress, counters: Counters): void {
  progress.currentPage = counters.pagesCompleted;
  progress.adsCollected = counters.collected;
  progress.newAds = counters.newAds;
  progress.duplicates = counters.duplicates;
  progress.errors = counters.errors;
}

async function fetchListing(url: string): Promise<{ ads: ParsedAd[]; warning?: string }> {
  const response = await fetch("/api/olx", {
    method: "POST",
    headers: { "content-type": "application/json", ...accessHeader() },
    body: JSON.stringify({ url }),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string; ads?: ParsedAd[]; warning?: string };
  if (response.status === 401) {
    forgetAccess();
    window.dispatchEvent(new Event("hh-access-denied"));
  }
  if (!response.ok) throw new Error(body.error ?? `Erro ${response.status}`);
  return { ads: body.ads ?? [], ...(body.warning ? { warning: body.warning } : {}) };
}
