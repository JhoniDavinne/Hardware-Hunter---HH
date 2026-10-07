export function dedupeByExternalId<T extends { externalId: string }>(
  ads: T[],
): { unique: T[]; duplicates: number } {
  const seen = new Set<string>();
  const unique: T[] = [];
  let duplicates = 0;
  for (const ad of ads) {
    if (seen.has(ad.externalId)) {
      duplicates += 1;
      continue;
    }
    seen.add(ad.externalId);
    unique.push(ad);
  }
  return { unique, duplicates };
}
