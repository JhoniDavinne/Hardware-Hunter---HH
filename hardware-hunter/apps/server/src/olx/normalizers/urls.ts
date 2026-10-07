import { createHash } from "node:crypto";

export function normalizeListingUrl(value: string): string {
  const url = new URL(value, "https://www.olx.com.br");
  url.hash = "";
  url.hostname = url.hostname.toLowerCase();
  if (url.pathname.endsWith("/") && url.pathname.length > 1) {
    url.pathname = url.pathname.slice(0, -1);
  }
  return url.toString();
}

export function isOlxAdUrl(value: string): boolean {
  try {
    const url = new URL(value, "https://www.olx.com.br");
    if (!/(^|\.)olx\.com\.br$/i.test(url.hostname)) return false;
    return /[-/]\d{6,}\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

export function extractOlxAdvertisementId(value: string): string {
  try {
    const url = new URL(value, "https://www.olx.com.br");
    const match = url.pathname.match(/(\d{6,})\/?$/);
    if (match?.[1]) return match[1];
    return hashUrl(normalizeListingUrl(url.toString()));
  } catch {
    return hashUrl(value.trim());
  }
}

function hashUrl(value: string): string {
  const digest = createHash("sha256").update(value).digest("hex").slice(0, 16);
  return `url:${digest}`;
}
