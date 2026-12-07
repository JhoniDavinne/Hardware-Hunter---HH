import { describe, expect, it } from "vitest";
import { matchesSelectedCategories, selectedCategorySlugs, subcategoryFromAdUrl } from "./categories.ts";

describe("subcategoria pela URL do anúncio", () => {
  it("lê o segmento logo depois de informática", () => {
    expect(
      subcategoryFromAdUrl("https://sp.olx.com.br/sao-paulo-e-regiao/informatica/memoria-ram/memoria-16gb-1541991998"),
    ).toBe("memoria-ram");
    expect(
      subcategoryFromAdUrl("https://sp.olx.com.br/sao-paulo-e-regiao/informatica/processadores/ryzen-1541991999"),
    ).toBe("processadores");
  });

  it("aceita só a subcategoria marcada", () => {
    const slugs = selectedCategorySlugs(["cpu"]);
    const cpu = "https://sp.olx.com.br/sao-paulo-e-regiao/informatica/processadores/ryzen-1541991999";
    const ram = "https://sp.olx.com.br/sao-paulo-e-regiao/informatica/memoria-ram/memoria-16gb-1541991998";
    expect(matchesSelectedCategories(cpu, slugs)).toBe(true);
    expect(matchesSelectedCategories(ram, slugs)).toBe(false);
    expect(matchesSelectedCategories(ram, [])).toBe(true);
  });
});
