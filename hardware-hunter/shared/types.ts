export type AdvertiserType = "private" | "professional" | "unknown";
export type RequiredMode = "ANY" | "ALL";
export type ExclusionMode = "hide" | "penalize";
export type OlxSort = "relevant" | "recent" | "price_asc" | "price_desc";
export type AdvertiserFilter = "both" | "private" | "professional";
export type SeenStatus = "new" | "seen" | "again";
export type RunStatus = "running" | "finished" | "cancelled" | "failed";

export interface OlxFilters {
  benefit?: number | null;
  benefits?: number[];
  advertiser: AdvertiserFilter;
  sort: OlxSort;
  minPrice?: number | null;
  maxPrice?: number | null;
}

export interface LocalFilters {
  keywords: string[];
  requiredKeywords: string[];
  requiredMode: RequiredMode;
  excludedKeywords: string[];
  exclusionMode: ExclusionMode;
  minimumScore: number;
}

export interface SearchRequest {
  query: string;
  categories: string[];
  location: string;
  olxFilters: OlxFilters;
  resultLimit: number;
  filters: LocalFilters;
}

export interface ScoreComponent {
  rule: string;
  points: number;
  reason: string;
}

export interface ScoreResult {
  total: number;
  components: ScoreComponent[];
}

export interface Advertisement {
  id?: number;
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
  advertiserType?: AdvertiserType;
  publishedAt?: string | null;
  rawText?: string;
  firstSeenAt?: string;
  lastSeenAt?: string;
  score: number;
  scoreBreakdown?: ScoreResult;
  tags: string[];
  matchedKeywords: string[];
  matchedRequiredKeywords: string[];
  matchedExcludedKeywords: string[];
  seenStatus?: SeenStatus;
  favorite?: boolean;
}

export interface SearchProgress {
  currentCategory: string | null;
  currentPage: number;
  totalPages: number;
  targetCount: number;
  adsCollected: number;
  newAds: number;
  duplicates: number;
  errors: number;
  urls: string[];
  message: string | null;
}

export interface RunMetrics {
  durationMs: number;
  pagesRequested: number;
  pagesCompleted: number;
  rawAds: number;
  duplicates: number;
  uniqueAds: number;
  afterFilters: number;
  newAds: number;
  highScore: number;
}

export interface SearchRun {
  id: number;
  savedSearchId: number | null;
  startedAt: string;
  finishedAt: string | null;
  status: RunStatus;
  progress: SearchProgress;
  metrics: RunMetrics | null;
  message: string | null;
}

export interface SearchRunResponse {
  run: SearchRun;
  advertisements: Advertisement[];
  summary: {
    found: number;
    newCount: number;
    known: number;
    highScore: number;
  };
}

export interface SavedSearch {
  id: number;
  name: string;
  request: SearchRequest;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  newToday: number;
  highScore: number;
  favorites: number;
  savedSearches: number;
}

export interface CategoryOption {
  id: string;
  slug: string;
  label: string;
}

export interface LocationOption {
  id: string;
  slug: string;
  label: string;
  state: string | null;
}

export interface UrlPreview {
  urls: string[];
  notice?: string;
}
