export interface OlxRequestPolicy {
  maxConcurrency: number;
  timeoutMs: number;
  retryCount: number;
  retryDelayMs: number;
  requestDelayMs: number;
}

export const DEFAULT_OLX_POLICY: OlxRequestPolicy = {
  maxConcurrency: 3,
  timeoutMs: 15_000,
  retryCount: 2,
  retryDelayMs: 600,
  requestDelayMs: 1_500,
};
