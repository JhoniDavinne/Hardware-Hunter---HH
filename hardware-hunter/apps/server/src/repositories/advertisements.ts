import type { Advertisement, DashboardStats, ScoreResult, SeenStatus } from "@shared/types";
import { query } from "../database/connection.ts";

export interface StoredAdInput {
  externalId: string; title: string; price: number | null; url: string; imageUrl: string | null;
  category?: string; subcategory?: string; city?: string; neighbourhood?: string; state?: string;
  advertiserType?: string; publishedAt?: string | null; rawText?: string; score: number;
  scoreBreakdown: ScoreResult; tags: string[]; matchedKeywords: string[];
  matchedRequiredKeywords: string[]; matchedExcludedKeywords: string[];
}

export function offerSeenStatus(previousPrice: number | null, nextPrice: number | null, firstTime: boolean): SeenStatus {
  if (firstTime) return "new";
  if (previousPrice != null && nextPrice != null && nextPrice < previousPrice) return "again";
  if (previousPrice !== nextPrice) return "new";
  return "seen";
}
export function seenFlag(status: SeenStatus): number { return status === "again" ? 2 : status === "new" ? 1 : 0; }
export function seenStatusFromFlag(flag: number | null | undefined): SeenStatus { return flag === 2 ? "again" : flag === 1 ? "new" : "seen"; }

export async function upsertAdvertisement(input: StoredAdInput, now = new Date().toISOString()): Promise<{ id: number; seenStatus: SeenStatus }> {
  const old = await query<{ id: number; price: number | null }>("SELECT id, price FROM advertisements WHERE external_id = ?", [input.externalId]);
  const values = [input.externalId, input.title, input.price, input.url, input.imageUrl, input.category ?? null,
    input.subcategory ?? null, input.city ?? null, input.neighbourhood ?? null, input.state ?? null,
    input.advertiserType ?? "unknown", input.publishedAt ?? null, input.rawText ?? null, now, now, input.score,
    JSON.stringify(input.scoreBreakdown), JSON.stringify(input.tags), JSON.stringify(input.matchedKeywords),
    JSON.stringify(input.matchedRequiredKeywords), JSON.stringify(input.matchedExcludedKeywords), now, now];
  if (!old.rows[0]) {
    const { rows } = await query<{ id: number }>(
      `INSERT INTO advertisements (external_id,title,price,url,image_url,category,subcategory,city,neighbourhood,state,
       advertiser_type,published_at,raw_text,first_seen_at,last_seen_at,score,score_breakdown,tags,matched_keywords,
       matched_required_keywords,matched_excluded_keywords,created_at,updated_at)
       VALUES (${values.slice(0, 23).map((_, i) => `$${i + 1}`).join(",")})
       ON CONFLICT (external_id) DO UPDATE SET title=EXCLUDED.title, price=EXCLUDED.price, url=EXCLUDED.url,
       image_url=EXCLUDED.image_url, category=EXCLUDED.category, subcategory=EXCLUDED.subcategory, city=EXCLUDED.city,
       neighbourhood=EXCLUDED.neighbourhood, state=EXCLUDED.state, advertiser_type=EXCLUDED.advertiser_type,
       published_at=EXCLUDED.published_at, raw_text=EXCLUDED.raw_text, last_seen_at=EXCLUDED.last_seen_at,
       score=EXCLUDED.score, score_breakdown=EXCLUDED.score_breakdown, tags=EXCLUDED.tags,
       matched_keywords=EXCLUDED.matched_keywords, matched_required_keywords=EXCLUDED.matched_required_keywords,
       matched_excluded_keywords=EXCLUDED.matched_excluded_keywords, updated_at=EXCLUDED.updated_at RETURNING id`, values);
    return { id: rows[0].id, seenStatus: "new" };
  }
  const existing = old.rows[0];
  await query(`UPDATE advertisements SET title=?,price=?,url=?,image_url=?,category=?,subcategory=?,city=?,neighbourhood=?,state=?,
    advertiser_type=?,published_at=?,raw_text=?,last_seen_at=?,score=?,score_breakdown=?,tags=?,matched_keywords=?,
    matched_required_keywords=?,matched_excluded_keywords=?,updated_at=? WHERE id=?`,
  [input.title,input.price,input.url,input.imageUrl,input.category??null,input.subcategory??null,input.city??null,
    input.neighbourhood??null,input.state??null,input.advertiserType??"unknown",input.publishedAt??null,input.rawText??null,
    now,input.score,JSON.stringify(input.scoreBreakdown),JSON.stringify(input.tags),JSON.stringify(input.matchedKeywords),
    JSON.stringify(input.matchedRequiredKeywords),JSON.stringify(input.matchedExcludedKeywords),now,existing.id]);
  return { id: existing.id, seenStatus: offerSeenStatus(existing.price, input.price, false) };
}

export async function listAdvertisements(options: { favorite?: boolean; limit: number }): Promise<Advertisement[]> {
  const where = options.favorite ? "WHERE f.id IS NOT NULL" : "";
  const { rows } = await query<AdRow>(`SELECT a.*, CASE WHEN f.id IS NULL THEN 0 ELSE 1 END AS favorite FROM advertisements a
    LEFT JOIN favorites f ON f.advertisement_id=a.id ${where} ORDER BY a.last_seen_at DESC LIMIT ?`, [options.limit]);
  return rows.map((row) => mapAd(row));
}
export async function getAdvertisement(id: number): Promise<Advertisement | undefined> {
  const { rows } = await query<AdRow>(`SELECT a.*, CASE WHEN f.id IS NULL THEN 0 ELSE 1 END AS favorite FROM advertisements a
    LEFT JOIN favorites f ON f.advertisement_id=a.id WHERE a.id=?`, [id]);
  return rows[0] ? mapAd(rows[0]) : undefined;
}
export async function setFavorite(id: number, notes?: string): Promise<void> {
  await query(`INSERT INTO favorites (advertisement_id,notes,created_at) VALUES (?,?,?)
    ON CONFLICT(advertisement_id) DO UPDATE SET notes=EXCLUDED.notes`, [id, notes ?? null, new Date().toISOString()]);
}
export async function removeFavorite(id: number): Promise<void> { await query("DELETE FROM favorites WHERE advertisement_id=?", [id]); }
export async function clearHistory(): Promise<{ removed: number; kept: number }> {
  const kept = await query<{ c: string }>("SELECT COUNT(*) AS c FROM favorites");
  const result = await query(`DELETE FROM advertisements a WHERE NOT EXISTS (SELECT 1 FROM favorites f WHERE f.advertisement_id=a.id)`);
  return { removed: result.rowCount ?? 0, kept: Number(kept.rows[0].c) };
}
export async function dashboardStats(): Promise<DashboardStats> {
  const { rows } = await query<DashboardStats>(`SELECT
    (SELECT COUNT(*) FROM advertisements WHERE first_seen_at::date=CURRENT_DATE) AS "newToday",
    (SELECT COUNT(*) FROM advertisements WHERE score>=80) AS "highScore",
    (SELECT COUNT(*) FROM favorites) AS favorites,
    (SELECT COUNT(*) FROM saved_searches) AS "savedSearches"`);
  const row = rows[0];
  return { newToday: Number(row.newToday), highScore: Number(row.highScore), favorites: Number(row.favorites), savedSearches: Number(row.savedSearches) };
}

export interface AdRow {
  id:number; external_id:string; title:string; price:number|null; url:string; image_url:string|null; category:string|null;
  subcategory:string|null; city:string|null; neighbourhood:string|null; state:string|null; advertiser_type:string|null;
  published_at:string|null; raw_text:string|null; first_seen_at:string; last_seen_at:string; score:number;
  score_breakdown:string|null; tags:string|null; matched_keywords:string|null; matched_required_keywords:string|null;
  matched_excluded_keywords:string|null; favorite?:number|string|boolean; is_new?:number;
}
export function mapAd(row: AdRow, seenStatus?: SeenStatus): Advertisement {
  const json = <T>(value:string|null,fallback:T):T => { if(!value)return fallback; try{return JSON.parse(value) as T;}catch{return fallback;} };
  const advertiser=row.advertiser_type;
  return { id:row.id, externalId:row.external_id, title:row.title, price:row.price, url:row.url, imageUrl:row.image_url,
    ...(row.category?{category:row.category}:{}), ...(row.subcategory?{subcategory:row.subcategory}:{}),
    ...(row.city?{city:row.city}:{}), ...(row.neighbourhood?{neighbourhood:row.neighbourhood}:{}), ...(row.state?{state:row.state}:{}),
    advertiserType:advertiser==="private"||advertiser==="professional"?advertiser:"unknown", publishedAt:row.published_at,
    ...(row.raw_text?{rawText:row.raw_text}:{}), firstSeenAt:row.first_seen_at, lastSeenAt:row.last_seen_at, score:row.score,
    scoreBreakdown:json(row.score_breakdown,{total:row.score,components:[]}), tags:json(row.tags,[]),
    matchedKeywords:json(row.matched_keywords,[]), matchedRequiredKeywords:json(row.matched_required_keywords,[]),
    matchedExcludedKeywords:json(row.matched_excluded_keywords,[]), seenStatus:seenStatus??seenStatusFromFlag(row.is_new),
    favorite:row.favorite===1||row.favorite==="1"||row.favorite===true };
}
