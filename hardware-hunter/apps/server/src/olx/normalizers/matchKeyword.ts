import { normalizeText } from "./normalizeText.ts";

const patternCache = new Map<string, RegExp>();

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function keywordToRegExp(needle: string): RegExp {
  const parts = needle.split(" ");
  const body = parts.map(escapeRegExp).join("\\s*");
  const last = parts[parts.length - 1] ?? "";
  const single = parts.length === 1;
  const shortPlain = single && last.length <= 3 && !/\d/.test(last);

  if (shortPlain) return new RegExp(`(?:^|\\s)${body}(?:s)?(?:\\s+|(?=\\d)|$)`);
  if (/\d$/.test(last)) return new RegExp(`(?:^|\\s)${body}(?!\\d)[a-z]*(?:\\s|$)`);
  const plural = single ? "(?:es|s)?" : "";
  return new RegExp(`(?:^|\\s)${body}${plural}(?:\\s|$)`);
}

export function textContainsKeyword(text: string, keyword: string): boolean {
  const haystack = normalizeText(text);
  const needle = normalizeText(keyword);
  if (!haystack || !needle) return false;

  let pattern = patternCache.get(needle);
  if (!pattern) {
    pattern = keywordToRegExp(needle);
    if (patternCache.size > 500) patternCache.clear();
    patternCache.set(needle, pattern);
  }
  return pattern.test(haystack);
}

export function matchedKeywords(text: string, keywords: string[]): string[] {
  return keywords.filter((keyword) => textContainsKeyword(text, keyword));
}
