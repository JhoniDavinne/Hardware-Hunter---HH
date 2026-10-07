export function parseKeywordList(value: string): string[] {
  const seen = new Set<string>();
  const keywords: string[] = [];

  for (const line of value.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase("pt-BR");
    if (seen.has(key)) continue;
    seen.add(key);
    keywords.push(trimmed);
  }

  return keywords;
}

export function formatKeywordList(keywords: string[]): string {
  return keywords.join("\n");
}
