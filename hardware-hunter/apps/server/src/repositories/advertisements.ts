import type { Advertisement, DashboardStats, ScoreResult, SeenStatus } from "@shared/types";
import { getDb } from "../database/connection";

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

export function offerSeenStatus(previousPrice: number | null, nextPrice: number | null, firstTime: boolean): SeenStatus {
  if (firstTime) return "new";
  if (previousPrice != null && nextPrice != null && nextPrice < previousPrice) return "again";
  if (previousPrice !== nextPrice) return "new";
  return "seen";
}

export function seenFlag(status: SeenStatus): number {
  if (status === "again") return 2;
  if (status === "new") return 1;
  return 0;
}

export function seenStatusFromFlag(flag: number | null | undefined): SeenStatus {
  if (flag === 2) return "again";
  if (flag === 1) return "new";
  return "seen";
}

export function upsertAdvertisement(input: StoredAdInput, now = new Date().toISOString()): { id: number; seenStatus: SeenStatus } {
  const db = getDb();
  const existing = db.prepare("SELECT id, price FROM advertisements WHERE external_id = ?").get(input.externalId) as
    | { id: number; price: number | null }
    | undefined;

  if (!existing) {
    const result = db
      .prepare(
        `INSERT INTO advertisements (
          external_id, title, price, url, image_url, category, subcategory, city, neighbourhood, state,
          advertiser_type, published_at, raw_text, first_seen_at, last_seen_at, score,
          score_breakdown, tags, matched_keywords, matched_required_keywords, matched_excluded_keywords,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.externalId,
        input.title,
        input.price,
        input.url,
        input.imageUrl,
        input.category ?? null,
        input.subcategory ?? null,
        input.city ?? null,
        input.neighbourhood ?? null,
        input.state ?? null,
        input.advertiserType ?? "unknown",
        input.publishedAt ?? null,
        input.rawText ?? null,
        now,
        now,
        input.score,
        JSON.stringify(input.scoreBreakdown),
        JSON.stringify(input.tags),
        JSON.stringify(input.matchedKeywords),
        JSON.stringify(input.matchedRequiredKeywords),
        JSON.stringify(input.matchedExcludedKeywords),
        now,
        now,
      );
    return { id: Number(result.lastInsertRowid), seenStatus: "new" };
  }

  db.prepare(
    `UPDATE advertisements SET
      title = ?, price = ?, url = ?, image_url = ?, category = ?, subcategory = ?, city = ?, neighbourhood = ?, state = ?,
      advertiser_type = ?, published_at = ?, raw_text = ?, last_seen_at = ?, score = ?, score_breakdown = ?,
      tags = ?, matched_keywords = ?, matched_required_keywords = ?, matched_excluded_keywords = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    input.title,
    input.price,
    input.url,
    input.imageUrl,
    input.category ?? null,
    input.subcategory ?? null,
    input.city ?? null,
    input.neighbourhood ?? null,
    input.state ?? null,
    input.advertiserType ?? "unknown",
    input.publishedAt ?? null,
    input.rawText ?? null,
    now,
    input.score,
    JSON.stringify(input.scoreBreakdown),
    JSON.stringify(input.tags),
    JSON.stringify(input.matchedKeywords),
    JSON.stringify(input.matchedRequiredKeywords),
    JSON.stringify(input.matchedExcludedKeywords),
    now,
    existing.id,
  );
  return { id: existing.id, seenStatus: offerSeenStatus(existing.price, input.price, false) };
}

export function listAdvertisements(options: { favorite?: boolean; limit: number }): Advertisement[] {
  const db = getDb();
  const where = options.favorite ? "WHERE f.id IS NOT NULL" : "";
  const rows = db
    .prepare(
      `SELECT a.*, CASE WHEN f.id IS NULL THEN 0 ELSE 1 END AS favorite
       FROM advertisements a
       LEFT JOIN favorites f ON f.advertisement_id = a.id
       ${where}
       ORDER BY a.last_seen_at DESC
       LIMIT ?`,
    )
    .all(options.limit) as AdRow[];
  return rows.map((row) => mapAd(row, row.favorite === 1 ? "seen" : "seen"));
}

export function getAdvertisement(id: number): Advertisement | undefined {
  const row = getDb()
    .prepare(
      `SELECT a.*, CASE WHEN f.id IS NULL THEN 0 ELSE 1 END AS favorite
       FROM advertisements a
       LEFT JOIN favorites f ON f.advertisement_id = a.id
       WHERE a.id = ?`,
    )
    .get(id) as AdRow | undefined;
  return row ? mapAd(row) : undefined;
}

export function setFavorite(id: number, notes?: string): void {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO favorites (advertisement_id, notes, created_at) VALUES (?, ?, ?)
       ON CONFLICT(advertisement_id) DO UPDATE SET notes = excluded.notes`,
    )
    .run(id, notes ?? null, now);
}

export function removeFavorite(id: number): void {
  getDb().prepare("DELETE FROM favorites WHERE advertisement_id = ?").run(id);
}

export function clearHistory(): { removed: number; kept: number } {
  const db = getDb();
  const kept = (db.prepare("SELECT COUNT(*) AS c FROM favorites").get() as { c: number }).c;
  const result = db
    .prepare(
      `DELETE FROM advertisements WHERE id IN (
        SELECT a.id FROM advertisements a
        LEFT JOIN favorites f ON f.advertisement_id = a.id
        WHERE f.advertisement_id IS NULL
      )`,
    )
    .run();
  return { removed: result.changes, kept };
}

export function dashboardStats(): DashboardStats {
  const row = getDb()
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM advertisements WHERE substr(first_seen_at, 1, 10) = substr(?, 1, 10)) AS newToday,
        (SELECT COUNT(*) FROM advertisements WHERE score >= 80) AS highScore,
        (SELECT COUNT(*) FROM favorites) AS favorites,
        (SELECT COUNT(*) FROM saved_searches) AS savedSearches`,
    )
    .get(new Date().toISOString()) as DashboardStats;
  return row;
}

export interface AdRow {
  id: number;
  external_id: string;
  title: string;
  price: number | null;
  url: string;
  image_url: string | null;
  category: string | null;
  subcategory: string | null;
  city: string | null;
  neighbourhood: string | null;
  state: string | null;
  advertiser_type: string | null;
  published_at: string | null;
  raw_text: string | null;
  first_seen_at: string;
  last_seen_at: string;
  score: number;
  score_breakdown: string | null;
  tags: string | null;
  matched_keywords: string | null;
  matched_required_keywords: string | null;
  matched_excluded_keywords: string | null;
  favorite?: number;
  is_new?: number;
}

export function mapAd(row: AdRow, seenStatus?: SeenStatus): Advertisement {
  const advertiser = row.advertiser_type;
  return {
    id: row.id,
    externalId: row.external_id,
    title: row.title,
    price: row.price,
    url: row.url,
    imageUrl: row.image_url,
    ...(row.category ? { category: row.category } : {}),
    ...(row.subcategory ? { subcategory: row.subcategory } : {}),
    ...(row.city ? { city: row.city } : {}),
    ...(row.neighbourhood ? { neighbourhood: row.neighbourhood } : {}),
    ...(row.state ? { state: row.state } : {}),
    advertiserType: advertiser === "private" || advertiser === "professional" ? advertiser : "unknown",
    publishedAt: row.published_at,
    ...(row.raw_text ? { rawText: row.raw_text } : {}),
    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,
    score: row.score,
    scoreBreakdown: parseJson<ScoreResult>(row.score_breakdown, { total: row.score, components: [] }),
    tags: parseJson<string[]>(row.tags, []),
    matchedKeywords: parseJson<string[]>(row.matched_keywords, []),
    matchedRequiredKeywords: parseJson<string[]>(row.matched_required_keywords, []),
    matchedExcludedKeywords: parseJson<string[]>(row.matched_excluded_keywords, []),
    seenStatus: seenStatus ?? seenStatusFromFlag(row.is_new),
    favorite: row.favorite === 1,
  };
}

function parseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
