import type { SavedSearch, SearchRequest } from "@shared/types";
import { getDb } from "../database/connection";

export function listSavedSearches(): SavedSearch[] {
  const rows = getDb().prepare("SELECT * FROM saved_searches ORDER BY updated_at DESC").all() as SavedRow[];
  return rows.map(mapSaved);
}

export function getSavedSearch(id: number): SavedSearch | undefined {
  const row = getDb().prepare("SELECT * FROM saved_searches WHERE id = ?").get(id) as SavedRow | undefined;
  return row ? mapSaved(row) : undefined;
}

export function createSavedSearch(name: string, request: SearchRequest): SavedSearch {
  const now = new Date().toISOString();
  const result = getDb()
    .prepare(
      `INSERT INTO saved_searches (
        name, query, categories, location, min_price, max_price, advertiser_type, olx_sort,
        required_keywords, keywords, excluded_keywords, minimum_score, benefit, result_limit,
        required_mode, exclusion_mode, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(...savedValues(name, request), now, now);
  const created = getSavedSearch(Number(result.lastInsertRowid));
  if (!created) throw new Error("Não foi possível salvar a pesquisa.");
  return created;
}

export function updateSavedSearch(id: number, name: string, request: SearchRequest): SavedSearch | undefined {
  const now = new Date().toISOString();
  const result = getDb()
    .prepare(
      `UPDATE saved_searches SET
        name = ?, query = ?, categories = ?, location = ?, min_price = ?, max_price = ?,
        advertiser_type = ?, olx_sort = ?, required_keywords = ?, keywords = ?, excluded_keywords = ?,
        minimum_score = ?, benefit = ?, result_limit = ?, required_mode = ?, exclusion_mode = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(...savedValues(name, request), now, id);
  if (result.changes === 0) return undefined;
  return getSavedSearch(id);
}

export function deleteSavedSearch(id: number): boolean {
  const result = getDb().prepare("DELETE FROM saved_searches WHERE id = ?").run(id);
  return result.changes > 0;
}

function savedValues(name: string, request: SearchRequest): unknown[] {
  return [
    name,
    request.query,
    JSON.stringify(request.categories),
    request.location,
    request.olxFilters.minPrice ?? null,
    request.olxFilters.maxPrice ?? null,
    request.olxFilters.advertiser,
    request.olxFilters.sort,
    JSON.stringify(request.filters.requiredKeywords),
    JSON.stringify(request.filters.keywords),
    JSON.stringify(request.filters.excludedKeywords),
    request.filters.minimumScore,
    request.olxFilters.benefit ?? request.olxFilters.benefits?.[0] ?? null,
    request.resultLimit,
    request.filters.requiredMode,
    request.filters.exclusionMode,
  ];
}

interface SavedRow {
  id: number;
  name: string;
  query: string;
  categories: string;
  location: string;
  min_price: number | null;
  max_price: number | null;
  advertiser_type: SearchRequest["olxFilters"]["advertiser"];
  olx_sort: SearchRequest["olxFilters"]["sort"];
  required_keywords: string;
  keywords: string;
  excluded_keywords: string;
  minimum_score: number;
  benefit: number | null;
  result_limit: number;
  required_mode: SearchRequest["filters"]["requiredMode"];
  exclusion_mode: SearchRequest["filters"]["exclusionMode"];
  created_at: string;
  updated_at: string;
}

function mapSaved(row: SavedRow): SavedSearch {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    request: {
      query: row.query,
      categories: parseList(row.categories),
      location: row.location,
      resultLimit: row.result_limit,
      olxFilters: {
        benefit: row.benefit,
        benefits: row.benefit ? [row.benefit] : [],
        advertiser: row.advertiser_type,
        sort: row.olx_sort,
        minPrice: row.min_price,
        maxPrice: row.max_price,
      },
      filters: {
        keywords: parseList(row.keywords),
        requiredKeywords: parseList(row.required_keywords),
        requiredMode: row.required_mode,
        excludedKeywords: parseList(row.excluded_keywords),
        exclusionMode: row.exclusion_mode,
        minimumScore: row.minimum_score,
      },
    },
  };
}

function parseList(value: string): string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}
