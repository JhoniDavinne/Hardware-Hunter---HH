import { describe, expect, it } from "vitest";
import type { SearchRequest } from "@shared/types";
import { OlxUrlBuilder } from "./OlxUrlBuilder.ts";
import { buildSearchUrls } from "./buildSearchUrls.ts";

describe("OlxUrlBuilder", () => {
  it("monta a URL com categoria, estado e filtros nativos", () => {
    const url = new OlxUrlBuilder()
      .category("informatica")
      .subcategory("pecas-de-hardware")
      .location("estado-sp")
      .query("defeito")
      .olxBenefit(2)
      .advertiser("p")
      .sort("recent")
      .price(100, 500)
      .page(8)
      .build();

    expect(url).toBe(
      "https://www.olx.com.br/informatica/pecas-de-hardware/estado-sp?q=defeito&opst=2&f=p&sf=1&ps=100&pe=500&o=8",
    );
  });

  it("inclui a página 1 e omite a ordenação relevante", () => {
    const url = new OlxUrlBuilder().location("brasil").query("rtx").sort("relevant").page(1).build();
    expect(url).toBe("https://www.olx.com.br/informatica/brasil?q=rtx&o=1");
  });
});

describe("buildSearchUrls", () => {
  it("pesquisa em informática e deixa a subcategoria para o filtro local", () => {
    const request: SearchRequest = {
      query: "defeito",
      categories: ["pecas-de-hardware", "processadores"],
      location: "estado-sp",
      olxFilters: { benefits: [2, 3], advertiser: "private", sort: "recent", minPrice: 100, maxPrice: 500 },
      resultLimit: 100,
      filters: {
        keywords: [],
        requiredKeywords: [],
        requiredMode: "ANY",
        excludedKeywords: [],
        exclusionMode: "hide",
        minimumScore: 0,
      },
    };

    const preview = buildSearchUrls(request, 1);
    expect(preview.urls).toEqual([
      "https://www.olx.com.br/informatica/estado-sp?q=defeito&opst=2&f=p&sf=1&ps=100&pe=500&o=1",
    ]);
    expect(preview.notice).toContain("um benefício por vez");
  });

  it("pesquisa só em informática quando nenhuma subcategoria é escolhida", () => {
    const request: SearchRequest = {
      query: "defeito",
      categories: [],
      location: "estado-sp",
      olxFilters: { advertiser: "private", sort: "recent", maxPrice: 1000 },
      resultLimit: 50,
      filters: {
        keywords: [],
        requiredKeywords: [],
        requiredMode: "ANY",
        excludedKeywords: [],
        exclusionMode: "hide",
        minimumScore: 0,
      },
    };

    expect(buildSearchUrls(request, 1).urls).toEqual([
      "https://www.olx.com.br/informatica/estado-sp?q=defeito&f=p&sf=1&pe=1000&o=1",
    ]);
  });
});
