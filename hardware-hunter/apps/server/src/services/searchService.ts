import type { RunMetrics, SearchProgress, SearchRequest, UrlPreview } from "@shared/types";
import { OlxHttpClient, OlxRefusedError } from "../olx/client/OlxHttpClient.ts";
import { matchesSelectedCategories, selectedCategorySlugs, subcategoryFromAdUrl } from "../olx/config/categories.ts";
import { DEFAULT_OLX_POLICY, type OlxRequestPolicy } from "../olx/config/policy.ts";
import { resolveLocation } from "../olx/config/locations.ts";
import { OlxSearchPageParser } from "../olx/parser/OlxSearchPageParser.ts";
import type { ParsedAd } from "../olx/parser/types.ts";
import { buildSearchUrls } from "../olx/url-builder/buildSearchUrls.ts";
import { decideLocalFilters } from "../filters/localFilters.ts";
import { dedupeByExternalId } from "../ranking/dedupe.ts";
import { calculateOpportunityScore } from "../ranking/scoreEngine.ts";
import { buildTags } from "../ranking/tagEngine.ts";
import { upsertAdvertisement } from "../repositories/advertisements.ts";
import { listTagRules } from "../repositories/tagRules.ts";
import { createRun, finishRun, getRunStatus, linkRunAd, updateRunProgress } from "../repositories/searchRuns.ts";
import { delay } from "../utils/guards.ts";
import { logger } from "../utils/logger.ts";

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

export class SearchService {
  private readonly client: OlxHttpClient;
  private readonly parser: OlxSearchPageParser;
  private readonly policy: OlxRequestPolicy;

  constructor(client = new OlxHttpClient(), parser = new OlxSearchPageParser(), policy: OlxRequestPolicy = DEFAULT_OLX_POLICY) {
    this.client = client;
    this.parser = parser;
    this.policy = policy;
  }

  async start(request: SearchRequest, savedSearchId: number | null = null): Promise<{ id: number; preview: UrlPreview }> {
    if (process.env.NODE_ENV === "production" && process.env.OLX_SEARCH_MODE !== "authorized") {
      throw new Error("A OLX recusou o servidor web (HTTP 403/429), provavelmente por causa do IP de datacenter. Na tela inicial, conecte ao Docker deste computador para fazer as buscas pela conexão local.");
    }
    selectedCategorySlugs(request.categories);
    const preview = buildSearchUrls(request, 1);
    const id = await createRun(savedSearchId, request.resultLimit);
    const execution = this.execute(id, request).catch(async (error: unknown) => {
      logger.error("busca falhou", error);
      await finishRun(id, "failed", null, readablePageError(error));
    });
    void execution;
    return { id, preview };
  }

  async execute(id: number, request: SearchRequest): Promise<void> {
    const started = Date.now();
    const selectedSlugs = selectedCategorySlugs(request.categories);
    const location = resolveLocation(request.location);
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
    const refused: { error: OlxRefusedError | null } = { error: null };

    logger.info("busca iniciada", id, request.query, selectedSlugs.join(",") || "informatica");

    let page = 1;
    let previousSignature = "";
    let emptyStreak = 0;
    let errorStreak = 0;

    while (counters.collected < request.resultLimit) {
      if (await getRunStatus(id) !== "running") return;
      const url = buildSearchUrls(request, page).urls[0];
      if (!url) break;
      progress.currentCategory = "informatica";
      progress.currentPage = page;
      progress.urls = [...progress.urls, url].slice(-20);

      let listingEnded = false;
      try {
        const html = await this.client.get(url);
        const parsed = this.parser.parse(html);
        if (parsed.warning) progress.message = parsed.warning;
        else if (progress.message?.toLowerCase().includes("has been closed") || progress.message?.includes("navegador da busca")) progress.message = null;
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
            await this.keepAd(id, ad, request, selectedSlugs, location?.state ?? null, counters);
          }
        }
      } catch (error) {
        if (error instanceof OlxRefusedError) {
          refused.error = error;
          listingEnded = true;
        } else {
          counters.errors += 1;
          errorStreak += 1;
          progress.message = readablePageError(error);
          logger.error(progress.message);
          if (errorStreak >= 3) listingEnded = true;
        }
      }

      counters.pagesCompleted += 1;
      await this.publish(id, progress, counters);
      if (listingEnded || counters.collected >= request.resultLimit) break;
      page += 1;
      await delay(this.policy.requestDelayMs);
    }

    if (await getRunStatus(id) !== "running") return;
    if (refused.error) {
      await finishRun(id, "failed", null, refused.error.message);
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
    const message = counters.collected === 0 ? progress.message : null;
    await finishRun(id, "finished", metrics, message);
    logger.info("busca finalizada", id, `${metrics.durationMs}ms`, metrics.afterFilters);
  }

  private async keepAd(
    runId: number,
    ad: ParsedAd,
    request: SearchRequest,
    selectedSlugs: string[],
    fallbackState: string | null,
    counters: Counters,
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
      tags: buildTags(ad.title, ad.rawText, await listTagRules()),
      matchedKeywords: decision.matchedKeywords,
      matchedRequiredKeywords: decision.matchedRequiredKeywords,
      matchedExcludedKeywords: decision.matchedExcludedKeywords,
    });
    await linkRunAd(runId, saved.id, saved.seenStatus, score.total);
    counters.collected += 1;
    if (saved.seenStatus !== "seen") counters.newAds += 1;
    if (score.total >= 80) counters.highScore += 1;
  }

  private async publish(id: number, progress: SearchProgress, counters: Counters): Promise<void> {
    progress.currentPage = counters.pagesCompleted;
    progress.adsCollected = counters.collected;
    progress.newAds = counters.newAds;
    progress.duplicates = counters.duplicates;
    progress.errors = counters.errors;
    await updateRunProgress(id, progress);
  }
}

export const searchService = new SearchService();

function readablePageError(error: unknown): string {
  if (error instanceof Error && error.message.toLowerCase().includes("has been closed")) {
    return "O navegador da busca foi reiniciado. Pesquise de novo.";
  }
  return error instanceof Error ? error.message : "Erro ao ler uma página.";
}
