import type {
  Advertisement,
  AdvertiserType,
  DashboardStats,
  RunMetrics,
  RunStatus,
  SavedSearch,
  ScoreResult,
  SearchProgress,
  SearchRequest,
  SearchRun,
  SearchRunResponse,
  SeenStatus,
} from "@shared/types";
import { TAG_RULES, tagFromInput, type TagRule } from "../../../server/src/ranking/tagRules";

export interface StoredAdInput {
  externalId: string;
  title: string;
  price: number | null;
  url: string;
  imageUrl: string | null;
  category?: string;
  subcategory?: string;
  city?: string;
  neighbourhood?: string;
  state?: string;
  advertiserType?: string;
  publishedAt?: string | null;
  rawText?: string;
  score: number;
  scoreBreakdown: ScoreResult;
  tags: string[];
  matchedKeywords: string[];
  matchedRequiredKeywords: string[];
  matchedExcludedKeywords: string[];
}

interface RunRecord {
  id?: number;
  savedSearchId: number | null;
  startedAt: string;
  finishedAt: string | null;
  status: RunStatus;
  progress: SearchProgress;
  metrics: RunMetrics | null;
  message: string | null;
}

interface RunAdLink {
  runId: number;
  advertisementId: number;
  seenStatus: SeenStatus;
  score: number;
}

interface FavoriteRecord {
  advertisementId: number;
  notes?: string;
  createdAt: string;
}

interface MetaRecord {
  key: string;
  value: string;
}

const DB_NAME = "hardware-hunter";
const DB_VERSION = 1;

const EMPTY_PROGRESS: SearchProgress = {
  currentCategory: null,
  currentPage: 0,
  totalPages: 0,
  targetCount: 0,
  adsCollected: 0,
  newAds: 0,
  duplicates: 0,
  errors: 0,
  urls: [],
  message: null,
};

let opening: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("advertisements")) {
        const ads = db.createObjectStore("advertisements", { keyPath: "id", autoIncrement: true });
        ads.createIndex("externalId", "externalId", { unique: true });
      }
      if (!db.objectStoreNames.contains("favorites")) db.createObjectStore("favorites", { keyPath: "advertisementId" });
      if (!db.objectStoreNames.contains("savedSearches")) db.createObjectStore("savedSearches", { keyPath: "id", autoIncrement: true });
      if (!db.objectStoreNames.contains("runs")) db.createObjectStore("runs", { keyPath: "id", autoIncrement: true });
      if (!db.objectStoreNames.contains("runAds")) {
        const links = db.createObjectStore("runAds", { keyPath: ["runId", "advertisementId"] });
        links.createIndex("runId", "runId");
      }
      if (!db.objectStoreNames.contains("tags")) db.createObjectStore("tags", { keyPath: "tag" });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      opening = null;
      reject(request.error ?? new Error("Não foi possível abrir o banco local."));
    };
  });
  return opening;
}

function requestOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falha ao ler o banco local."));
  });
}

function transaction<T>(names: string[], mode: IDBTransactionMode, run: (store: (name: string) => IDBObjectStore) => Promise<T>): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const current = db.transaction(names, mode);
        let completed = false;
        let resultReady = false;
        let failed = false;
        let result: T;
        const finish = (): void => {
          if (!failed && completed && resultReady) resolve(result);
        };
        const fail = (error: unknown): void => {
          if (failed) return;
          failed = true;
          reject(error instanceof Error ? error : new Error("Falha no banco local."));
        };
        current.oncomplete = () => {
          completed = true;
          finish();
        };
        current.onerror = () => fail(current.error ?? new Error("Falha no banco local."));
        current.onabort = () => fail(current.error ?? new Error("Transação abortada."));
        run((name) => current.objectStore(name)).then(
          (value) => {
            result = value;
            resultReady = true;
            finish();
          },
          (error: unknown) => {
            try {
              current.abort();
            } catch {
              fail(error);
              return;
            }
            fail(error);
          },
        );
      }),
  );
}

export function offerSeenStatus(previousPrice: number | null, nextPrice: number | null, firstTime: boolean): SeenStatus {
  if (firstTime) return "new";
  if (previousPrice != null && nextPrice != null && nextPrice < previousPrice) return "again";
  if (previousPrice !== nextPrice) return "new";
  return "seen";
}

export async function upsertAdvertisement(input: StoredAdInput, now = new Date().toISOString()): Promise<{ id: number; seenStatus: SeenStatus }> {
  return transaction(["advertisements"], "readwrite", async (store) => {
    const ads = store("advertisements");
    const existing = (await requestOf(ads.index("externalId").get(input.externalId))) as Advertisement | undefined;
    const advertiserType = advertiserOf(input.advertiserType);
    if (!existing?.id) {
      const created: Advertisement = {
        externalId: input.externalId,
        title: input.title,
        price: input.price,
        url: input.url,
        imageUrl: input.imageUrl,
        score: input.score,
        scoreBreakdown: input.scoreBreakdown,
        tags: input.tags,
        matchedKeywords: input.matchedKeywords,
        matchedRequiredKeywords: input.matchedRequiredKeywords,
        matchedExcludedKeywords: input.matchedExcludedKeywords,
        advertiserType,
        publishedAt: input.publishedAt ?? null,
        firstSeenAt: now,
        lastSeenAt: now,
        ...(input.category ? { category: input.category } : {}),
        ...(input.subcategory ? { subcategory: input.subcategory } : {}),
        ...(input.city ? { city: input.city } : {}),
        ...(input.neighbourhood ? { neighbourhood: input.neighbourhood } : {}),
        ...(input.state ? { state: input.state } : {}),
        ...(input.rawText ? { rawText: input.rawText } : {}),
      };
      const id = (await requestOf(ads.add(created))) as number;
      return { id, seenStatus: "new" };
    }
    const seenStatus = offerSeenStatus(existing.price, input.price, false);
    const next: Advertisement = {
      ...existing,
      title: input.title,
      price: input.price,
      url: input.url,
      imageUrl: input.imageUrl,
      score: input.score,
      scoreBreakdown: input.scoreBreakdown,
      tags: input.tags,
      matchedKeywords: input.matchedKeywords,
      matchedRequiredKeywords: input.matchedRequiredKeywords,
      matchedExcludedKeywords: input.matchedExcludedKeywords,
      advertiserType,
      publishedAt: input.publishedAt ?? null,
      lastSeenAt: now,
      ...(input.category ? { category: input.category } : {}),
      ...(input.subcategory ? { subcategory: input.subcategory } : {}),
      ...(input.city ? { city: input.city } : {}),
      ...(input.neighbourhood ? { neighbourhood: input.neighbourhood } : {}),
      ...(input.state ? { state: input.state } : {}),
      ...(input.rawText ? { rawText: input.rawText } : {}),
    };
    await requestOf(ads.put(next));
    return { id: existing.id, seenStatus };
  });
}

export async function listAdvertisements(favoriteOnly: boolean, limit: number): Promise<Advertisement[]> {
  return transaction(["advertisements", "favorites"], "readonly", async (store) => {
    const rows = (await requestOf(store("advertisements").getAll())) as Advertisement[];
    const favorites = new Set(((await requestOf(store("favorites").getAll())) as FavoriteRecord[]).map((item) => item.advertisementId));
    return rows
      .filter((ad) => ad.id != null && (!favoriteOnly || favorites.has(ad.id)))
      .sort((left, right) => (right.lastSeenAt ?? "").localeCompare(left.lastSeenAt ?? ""))
      .slice(0, limit)
      .map((ad) => ({ ...ad, favorite: ad.id != null && favorites.has(ad.id), seenStatus: "seen" as const }));
  });
}

export async function setFavorite(id: number): Promise<void> {
  await transaction(["favorites"], "readwrite", async (store) => {
    await requestOf(store("favorites").put({ advertisementId: id, createdAt: new Date().toISOString() } satisfies FavoriteRecord));
  });
}

export async function removeFavorite(id: number): Promise<void> {
  await transaction(["favorites"], "readwrite", async (store) => {
    await requestOf(store("favorites").delete(id));
  });
}

export async function clearHistory(): Promise<number> {
  return transaction(["advertisements", "favorites", "runAds"], "readwrite", async (store) => {
    const ads = store("advertisements");
    const favorites = store("favorites");
    const links = store("runAds");
    const rows = (await requestOf(ads.getAll())) as Advertisement[];
    const related = (await requestOf(links.getAll())) as RunAdLink[];
    let removed = 0;
    for (const ad of rows) {
      if (ad.id == null) continue;
      const favorite = (await requestOf(favorites.get(ad.id))) as FavoriteRecord | undefined;
      if (favorite) continue;
      await requestOf(ads.delete(ad.id));
      for (const link of related) {
        if (link.advertisementId === ad.id) await requestOf(links.delete([link.runId, link.advertisementId]));
      }
      removed += 1;
    }
    return removed;
  });
}

export async function dashboardStats(): Promise<DashboardStats> {
  const today = new Date().toISOString().slice(0, 10);
  return transaction(["advertisements", "favorites", "savedSearches"], "readonly", async (store) => {
    const ads = (await requestOf(store("advertisements").getAll())) as Advertisement[];
    const favorites = (await requestOf(store("favorites").getAll())) as FavoriteRecord[];
    const saved = (await requestOf(store("savedSearches").getAll())) as SavedSearch[];
    return {
      newToday: ads.filter((ad) => (ad.firstSeenAt ?? "").slice(0, 10) === today).length,
      highScore: ads.filter((ad) => ad.score >= 80).length,
      favorites: favorites.length,
      savedSearches: saved.length,
    };
  });
}

export async function listSavedSearches(): Promise<SavedSearch[]> {
  return transaction(["savedSearches"], "readonly", async (store) => {
    const rows = (await requestOf(store("savedSearches").getAll())) as SavedSearch[];
    return rows.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  });
}

export async function getSavedSearch(id: number): Promise<SavedSearch | undefined> {
  return transaction(["savedSearches"], "readonly", async (store) => {
    return ((await requestOf(store("savedSearches").get(id))) as SavedSearch | undefined) ?? undefined;
  });
}

export async function createSavedSearch(name: string, request: SearchRequest): Promise<SavedSearch> {
  const now = new Date().toISOString();
  return transaction(["savedSearches"], "readwrite", async (store) => {
    const record: Omit<SavedSearch, "id"> = { name, request, createdAt: now, updatedAt: now };
    const id = (await requestOf(store("savedSearches").add(record))) as number;
    return { ...record, id };
  });
}

export async function updateSavedSearch(id: number, name: string, request: SearchRequest): Promise<SavedSearch | undefined> {
  return transaction(["savedSearches"], "readwrite", async (store) => {
    const saved = store("savedSearches");
    const existing = (await requestOf(saved.get(id))) as SavedSearch | undefined;
    if (!existing) return undefined;
    const next: SavedSearch = { ...existing, name, request, updatedAt: new Date().toISOString() };
    await requestOf(saved.put(next));
    return next;
  });
}

export async function deleteSavedSearch(id: number): Promise<boolean> {
  return transaction(["savedSearches"], "readwrite", async (store) => {
    const saved = store("savedSearches");
    const existing = await requestOf(saved.get(id));
    if (!existing) return false;
    await requestOf(saved.delete(id));
    return true;
  });
}

export async function createRun(savedSearchId: number | null, targetCount: number): Promise<number> {
  const record: RunRecord = {
    savedSearchId,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    status: "running",
    progress: { ...EMPTY_PROGRESS, targetCount },
    metrics: null,
    message: null,
  };
  return transaction(["runs"], "readwrite", async (store) => (await requestOf(store("runs").add(record))) as number);
}

export async function getRunStatus(id: number): Promise<RunStatus | undefined> {
  const found = await getRun(id);
  return found?.run.status;
}

export async function updateRunProgress(id: number, progress: SearchProgress): Promise<void> {
  await transaction(["runs"], "readwrite", async (store) => {
    const runs = store("runs");
    const existing = (await requestOf(runs.get(id))) as RunRecord | undefined;
    if (!existing || existing.status !== "running") return;
    await requestOf(runs.put({ ...existing, id, progress, message: progress.message }));
  });
}

export async function linkRunAd(runId: number, advertisementId: number, seenStatus: SeenStatus, score: number): Promise<void> {
  await transaction(["runAds"], "readwrite", async (store) => {
    await requestOf(store("runAds").put({ runId, advertisementId, seenStatus, score } satisfies RunAdLink));
  });
}

export async function finishRun(id: number, status: Exclude<RunStatus, "running">, metrics: RunMetrics | null, message: string | null): Promise<void> {
  await transaction(["runs"], "readwrite", async (store) => {
    const runs = store("runs");
    const existing = (await requestOf(runs.get(id))) as RunRecord | undefined;
    if (!existing || existing.status !== "running") return;
    await requestOf(runs.put({ ...existing, id, status, finishedAt: new Date().toISOString(), metrics, message }));
  });
}

export async function cancelRun(id: number): Promise<boolean> {
  return transaction(["runs"], "readwrite", async (store) => {
    const runs = store("runs");
    const existing = (await requestOf(runs.get(id))) as RunRecord | undefined;
    if (!existing || existing.status !== "running") return false;
    await requestOf(runs.put({ ...existing, id, status: "cancelled", finishedAt: new Date().toISOString(), message: "Busca cancelada." }));
    return true;
  });
}

export async function latestRunId(): Promise<number | null> {
  return transaction(["runs"], "readonly", async (store) => {
    const rows = (await requestOf(store("runs").getAll())) as RunRecord[];
    const ids = rows.flatMap((row) => (row.id == null ? [] : [row.id]));
    if (ids.length === 0) return null;
    return Math.max(...ids);
  });
}

export async function getRun(id: number): Promise<{ run: SearchRun; advertisements: Advertisement[] } | undefined> {
  return transaction(["runs", "runAds", "advertisements", "favorites"], "readonly", async (store) => {
    const row = (await requestOf(store("runs").get(id))) as RunRecord | undefined;
    if (!row?.id) return undefined;
    const links = (await requestOf(store("runAds").index("runId").getAll(id))) as RunAdLink[];
    const favorites = new Set(((await requestOf(store("favorites").getAll())) as FavoriteRecord[]).map((item) => item.advertisementId));
    const advertisements: Advertisement[] = [];
    for (const link of links) {
      const ad = (await requestOf(store("advertisements").get(link.advertisementId))) as Advertisement | undefined;
      if (!ad) continue;
      advertisements.push({ ...ad, seenStatus: link.seenStatus, favorite: favorites.has(link.advertisementId) });
    }
    advertisements.sort((left, right) => right.score - left.score);
    const run: SearchRun = {
      id: row.id,
      savedSearchId: row.savedSearchId,
      startedAt: row.startedAt,
      finishedAt: row.finishedAt,
      status: row.status,
      progress: row.progress,
      metrics: row.metrics,
      message: row.message,
    };
    return { run, advertisements };
  });
}

export async function runResponse(id: number): Promise<SearchRunResponse | undefined> {
  const found = await getRun(id);
  if (!found) return undefined;
  const highScore = found.advertisements.filter((ad) => ad.score >= 80).length;
  const newCount = found.advertisements.filter((ad) => ad.seenStatus === "new" || ad.seenStatus === "again").length;
  return {
    ...found,
    summary: {
      found: found.advertisements.length,
      newCount,
      known: found.advertisements.length - newCount,
      highScore,
    },
  };
}

export async function listTagRules(): Promise<TagRule[]> {
  return transaction(["tags", "meta"], "readwrite", async (store) => {
    const meta = store("meta");
    const tags = store("tags");
    const seeded = (await requestOf(meta.get("tags_seeded"))) as MetaRecord | undefined;
    if (!seeded) {
      for (const rule of TAG_RULES) await requestOf(tags.put(rule));
      await requestOf(meta.put({ key: "tags_seeded", value: "1" } satisfies MetaRecord));
    }
    const rows = (await requestOf(tags.getAll())) as TagRule[];
    return rows.sort((left, right) => left.tag.localeCompare(right.tag, "pt-BR"));
  });
}

export async function createTagRule(input: string): Promise<{ ok: true; rule: TagRule } | { ok: false; error: string }> {
  const rule = tagFromInput(input);
  if (!rule) return { ok: false, error: "Informe um nome de tag com até 40 caracteres." };
  return transaction(["tags", "meta"], "readwrite", async (store) => {
    const tags = store("tags");
    const meta = store("meta");
    const seeded = (await requestOf(meta.get("tags_seeded"))) as MetaRecord | undefined;
    if (!seeded) {
      for (const item of TAG_RULES) await requestOf(tags.put(item));
      await requestOf(meta.put({ key: "tags_seeded", value: "1" } satisfies MetaRecord));
    }
    const existing = (await requestOf(tags.get(rule.tag))) as TagRule | undefined;
    if (existing) return { ok: false, error: "Essa tag já existe." };
    await requestOf(tags.add(rule));
    return { ok: true, rule };
  });
}

export async function deleteTagRule(tag: string): Promise<boolean> {
  return transaction(["tags", "meta"], "readwrite", async (store) => {
    const tags = store("tags");
    const meta = store("meta");
    const seeded = (await requestOf(meta.get("tags_seeded"))) as MetaRecord | undefined;
    if (!seeded) {
      for (const item of TAG_RULES) await requestOf(tags.put(item));
      await requestOf(meta.put({ key: "tags_seeded", value: "1" } satisfies MetaRecord));
    }
    const existing = await requestOf(tags.get(tag));
    if (!existing) return false;
    await requestOf(tags.delete(tag));
    return true;
  });
}

function advertiserOf(value: string | undefined): AdvertiserType {
  if (value === "private" || value === "professional" || value === "unknown") return value;
  return "unknown";
}
