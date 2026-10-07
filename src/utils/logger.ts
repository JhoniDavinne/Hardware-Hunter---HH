const DEBUG = false;

export function logDebug(...args: unknown[]): void {
  if (!DEBUG && !import.meta.env.DEV) return;
  console.debug("[OLX Hunter]", ...args);
}
