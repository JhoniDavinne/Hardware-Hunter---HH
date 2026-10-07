export interface OlxCategory {
  id: string;
  slug: string;
  label: string;
  scoreWeight: number;
}

export const OLX_CATEGORIES: OlxCategory[] = [
  { id: "computers", slug: "computadores-e-desktops", label: "Computadores e desktops", scoreWeight: 6 },
  { id: "notebooks", slug: "notebooks", label: "Notebooks", scoreWeight: 0 },
  { id: "monitors", slug: "monitores", label: "Monitores", scoreWeight: 4 },
  { id: "storage", slug: "armazenamento", label: "Armazenamento", scoreWeight: 6 },
  { id: "ram", slug: "memoria-ram", label: "Memória RAM", scoreWeight: 6 },
  { id: "gpu", slug: "placas-de-video", label: "Placas de vídeo", scoreWeight: 10 },
  {
    id: "peripherals",
    slug: "perifericos-e-acessorios-de-computador",
    label: "Periféricos e acessórios",
    scoreWeight: 2,
  },
  { id: "hardware", slug: "pecas-de-hardware", label: "Peças de hardware", scoreWeight: 10 },
  { id: "cpu", slug: "processadores", label: "Processadores", scoreWeight: 8 },
];

export function resolveCategory(value: string): OlxCategory | undefined {
  return OLX_CATEGORIES.find((category) => category.slug === value || category.id === value);
}

export function selectedCategorySlugs(categories: string[]): string[] {
  return categories.map((value) => {
    const category = resolveCategory(value);
    if (!category) throw new Error(`Categoria inválida: ${value}`);
    return category.slug;
  });
}

export function subcategoryFromAdUrl(value: string): string | null {
  try {
    const parts = new URL(value, "https://www.olx.com.br").pathname.split("/").filter(Boolean);
    const index = parts.indexOf("informatica");
    const slug = index >= 0 ? parts[index + 1] : undefined;
    if (!slug || /^\d+$/.test(slug)) return null;
    return slug;
  } catch {
    return null;
  }
}

export function matchesSelectedCategories(url: string, slugs: string[]): boolean {
  if (slugs.length === 0) return true;
  const slug = subcategoryFromAdUrl(url);
  return slug != null && slugs.includes(slug);
}
