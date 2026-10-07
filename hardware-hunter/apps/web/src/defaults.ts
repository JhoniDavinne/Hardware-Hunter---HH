import type { CategoryOption, SearchRequest } from "@shared/types";

export const categoryOptions: CategoryOption[] = [
  { id: "computers", slug: "computadores-e-desktops", label: "Computadores e desktops" },
  { id: "notebooks", slug: "notebooks", label: "Notebooks" },
  { id: "monitors", slug: "monitores", label: "Monitores" },
  { id: "storage", slug: "armazenamento", label: "Armazenamento" },
  { id: "ram", slug: "memoria-ram", label: "Memória RAM" },
  { id: "gpu", slug: "placas-de-video", label: "Placas de vídeo" },
  { id: "peripherals", slug: "perifericos-e-acessorios-de-computador", label: "Periféricos e acessórios" },
  { id: "hardware", slug: "pecas-de-hardware", label: "Peças de hardware" },
  { id: "cpu", slug: "processadores", label: "Processadores" },
];

export const defaultRequest: SearchRequest = {
  query: "defeito",
  categories: ["pecas-de-hardware", "processadores"],
  location: "estado-sp",
  olxFilters: {
    benefit: null,
    benefits: [],
    advertiser: "private",
    sort: "recent",
    minPrice: 100,
    maxPrice: 500,
  },
  resultLimit: 100,
  filters: {
    keywords: ["defeito", "não liga", "sem vídeo"],
    requiredKeywords: [],
    requiredMode: "ANY",
    excludedKeywords: [],
    exclusionMode: "hide",
    minimumScore: 0,
  },
};

export function lines(value: string): string[] {
  const seen = new Set<string>();
  const keywords: string[] = [];

  for (const part of value.split(/[\n,]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase("pt-BR");
    if (seen.has(key)) continue;
    seen.add(key);
    keywords.push(trimmed);
  }

  return keywords;
}

export function unlines(values: string[]): string {
  return values.join(", ");
}
