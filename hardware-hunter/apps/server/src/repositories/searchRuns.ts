import type { Advertisement, RunMetrics, RunStatus, SearchProgress, SearchRun, SeenStatus } from "@shared/types";
import { getDb } from "../database/connection";
import { mapAd, seenFlag, seenStatusFromFlag, type AdRow } from "./advertisements";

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

export function createRun(savedSearchId: number | null, targetCount: number): number {
  const now = new Date().toISOString();
  const progress: SearchProgress = { ...EMPTY_PROGRESS, targetCount };
  const result = getDb()
    .prepare(
      `INSERT INTO search_runs (
        saved_search_id, started_at, status, pages_requested, pages_completed, ads_found, new_ads, duplicates, errors, progress
      ) VALUES (?, ?, 'running', ?, 0, 0, 0, 0, 0, ?)`,
    )
    .run(savedSearchId, now, 0, JSON.stringify(progress));
  return Number(result.lastInsertRowid);
}

export function getRunStatus(id: number): RunStatus | undefined {
  const row = getDb().prepare("SELECT status FROM search_runs WHERE id = ?").get(id) as { status: RunStatus } | undefined;
  return row?.status;
}

export function updateRunProgress(id: number, progress: SearchProgress): void {
  getDb()
    .prepare(
      `UPDATE search_runs SET
        pages_completed = ?, ads_found = ?, new_ads = ?, duplicates = ?, errors = ?, progress = ?, message = ?
       WHERE id = ? AND status = 'running'`,
    )
    .run(
      progress.currentPage,
      progress.adsCollected,
      progress.newAds,
      progress.duplicates,
      progress.errors,
      JSON.stringify(progress),
      progress.message,
      id,
    );
}

export function linkRunAd(runId: number, advertisementId: number, seenStatus: SeenStatus, score: number): void {
  getDb()
    .prepare(
      `INSERT INTO search_run_ads (run_id, advertisement_id, is_new, score) VALUES (?, ?, ?, ?)
       ON CONFLICT(run_id, advertisement_id) DO UPDATE SET is_new = excluded.is_new, score = excluded.score`,
    )
    .run(runId, advertisementId, seenFlag(seenStatus), score);
}

export function finishRun(id: number, status: Exclude<RunStatus, "running">, metrics: RunMetrics | null, message: string | null): void {
  getDb()
    .prepare(
      `UPDATE search_runs SET status = ?, finished_at = ?, metrics = ?, message = ?
       WHERE id = ? AND status = 'running'`,
    )
    .run(status, new Date().toISOString(), metrics ? JSON.stringify(metrics) : null, message, id);
}

export function cancelRun(id: number): boolean {
  const result = getDb()
    .prepare("UPDATE search_runs SET status = 'cancelled', finished_at = ?, message = ? WHERE id = ? AND status = 'running'")
    .run(new Date().toISOString(), "Busca cancelada.", id);
  return result.changes > 0;
}

export function latestRunId(): number | null {
  const row = getDb().prepare("SELECT id FROM search_runs ORDER BY id DESC LIMIT 1").get() as { id: number } | undefined;
  return row?.id ?? null;
}

export function getRun(id: number): { run: SearchRun; advertisements: Advertisement[] } | undefined {
  const row = getDb().prepare("SELECT * FROM search_runs WHERE id = ?").get(id) as RunRow | undefined;
  if (!row) return undefined;
  const ads = getDb()
    .prepare(
      `SELECT a.*, s.is_new, CASE WHEN f.id IS NULL THEN 0 ELSE 1 END AS favorite
       FROM search_run_ads s
       JOIN advertisements a ON a.id = s.advertisement_id
       LEFT JOIN favorites f ON f.advertisement_id = a.id
       WHERE s.run_id = ?
       ORDER BY s.score DESC`,
    )
    .all(id) as AdRow[];

  return {
    run: mapRun(row),
    advertisements: ads.map((ad) => mapAd(ad, seenStatusFromFlag(ad.is_new))),
  };
}

interface RunRow {
  id: number;
  saved_search_id: number | null;
  started_at: string;
  finished_at: string | null;
  status: RunStatus;
  pages_requested: number;
  pages_completed: number;
  ads_found: number;
  new_ads: number;
  duplicates: number;
  errors: number;
  progress: string | null;
  metrics: string | null;
  message: string | null;
}

function mapRun(row: RunRow): SearchRun {
  return {
    id: row.id,
    savedSearchId: row.saved_search_id,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    status: row.status,
    progress: parseJson<SearchProgress>(row.progress, {
      ...EMPTY_PROGRESS,
      totalPages: row.pages_requested,
      currentPage: row.pages_completed,
      adsCollected: row.ads_found,
      newAds: row.new_ads,
      duplicates: row.duplicates,
      errors: row.errors,
      message: row.message,
    }),
    metrics: parseJson<RunMetrics | null>(row.metrics, null),
    message: row.message,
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
