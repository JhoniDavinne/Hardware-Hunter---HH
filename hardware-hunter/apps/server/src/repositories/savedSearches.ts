import type { SavedSearch, SearchRequest } from "@shared/types";
import { query } from "../database/connection.ts";

export async function listSavedSearches(): Promise<SavedSearch[]> {
  const { rows } = await query<SavedRow>("SELECT * FROM saved_searches ORDER BY updated_at DESC");
  return rows.map(mapSaved);
}

export async function getSavedSearch(id: number): Promise<SavedSearch | undefined> {
  const { rows } = await query<SavedRow>("SELECT * FROM saved_searches WHERE id = ?", [id]);
  return rows[0] ? mapSaved(rows[0]) : undefined;
}

export async function createSavedSearch(name: string, request: SearchRequest): Promise<SavedSearch> {
  const now = new Date().toISOString();
  const values = savedValues(name, request);
  const { rows } = await query<SavedRow>(
    `INSERT INTO saved_searches (
      name, query, categories, location, min_price, max_price, advertiser_type, olx_sort,
      required_keywords, keywords, excluded_keywords, minimum_score, benefit, result_limit,
      required_mode, exclusion_mode, created_at, updated_at
    ) VALUES (${values.map((_, i) => `$${i + 1}`).join(", ")}, $${values.length + 1}, $${values.length + 2}) RETURNING *`,
    [...values, now, now],
  );
  return mapSaved(rows[0]);
}

export async function updateSavedSearch(id: number, name: string, request: SearchRequest): Promise<SavedSearch | undefined> {
  const now = new Date().toISOString();
  const values = savedValues(name, request);
  const assignments = [
    "name", "query", "categories", "location", "min_price", "max_price", "advertiser_type", "olx_sort",
    "required_keywords", "keywords", "excluded_keywords", "minimum_score", "benefit", "result_limit", "required_mode", "exclusion_mode",
  ].map((column, i) => `${column} = $${i + 1}`);
  const { rows } = await query<SavedRow>(
    `UPDATE saved_searches SET ${assignments.join(", ")}, updated_at = $${values.length + 1} WHERE id = $${values.length + 2} RETURNING *`,
    [...values, now, id],
  );
  return rows[0] ? mapSaved(rows[0]) : undefined;
}

export async function deleteSavedSearch(id: number): Promise<boolean> {
  const result = await query("DELETE FROM saved_searches WHERE id = ?", [id]);
  return (result.rowCount ?? 0) > 0;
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
