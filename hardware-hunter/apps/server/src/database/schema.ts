export const SCHEMA = `
CREATE TABLE IF NOT EXISTS advertisements (
  id BIGSERIAL PRIMARY KEY,
  external_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  price REAL,
  url TEXT NOT NULL,
  image_url TEXT,
  category TEXT,
  subcategory TEXT,
  city TEXT,
  neighbourhood TEXT,
  state TEXT,
  advertiser_type TEXT,
  published_at TEXT,
  raw_text TEXT,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  score_breakdown TEXT,
  tags TEXT,
  matched_keywords TEXT,
  matched_required_keywords TEXT,
  matched_excluded_keywords TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
  id BIGSERIAL PRIMARY KEY,
  advertisement_id BIGINT NOT NULL UNIQUE,
  notes TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (advertisement_id) REFERENCES advertisements(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS saved_searches (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  query TEXT NOT NULL,
  categories TEXT NOT NULL,
  location TEXT NOT NULL,
  min_price REAL,
  max_price REAL,
  advertiser_type TEXT NOT NULL,
  olx_sort TEXT NOT NULL,
  required_keywords TEXT NOT NULL,
  keywords TEXT NOT NULL,
  excluded_keywords TEXT NOT NULL,
  minimum_score INTEGER NOT NULL,
  benefit INTEGER,
  result_limit INTEGER NOT NULL,
  required_mode TEXT NOT NULL,
  exclusion_mode TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS search_runs (
  id BIGSERIAL PRIMARY KEY,
  saved_search_id BIGINT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  pages_requested INTEGER NOT NULL DEFAULT 0,
  pages_completed INTEGER NOT NULL DEFAULT 0,
  ads_found INTEGER NOT NULL DEFAULT 0,
  new_ads INTEGER NOT NULL DEFAULT 0,
  duplicates INTEGER NOT NULL DEFAULT 0,
  errors INTEGER NOT NULL DEFAULT 0,
  progress TEXT,
  metrics TEXT,
  message TEXT,
  FOREIGN KEY (saved_search_id) REFERENCES saved_searches(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tag_rules (
  tag TEXT PRIMARY KEY,
  keywords TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS search_run_ads (
  run_id BIGINT NOT NULL,
  advertisement_id BIGINT NOT NULL,
  is_new INTEGER NOT NULL,
  score INTEGER NOT NULL,
  PRIMARY KEY (run_id, advertisement_id),
  FOREIGN KEY (run_id) REFERENCES search_runs(id) ON DELETE CASCADE,
  FOREIGN KEY (advertisement_id) REFERENCES advertisements(id) ON DELETE CASCADE
);
`;
