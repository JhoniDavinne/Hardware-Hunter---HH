import type { SearchRequest } from "@shared/types";
import { buildSearchUrls } from "../olx/url-builder/buildSearchUrls.ts";

const filters: SearchRequest["filters"] = {
  keywords: [],
  requiredKeywords: [],
  requiredMode: "ANY",
  excludedKeywords: [],
  exclusionMode: "hide",
  minimumScore: 0,
};

const pipelines: Array<{ name: string; request: SearchRequest }> = [
  {
    name: "Informática inteira, SP, defeito até R$ 1000",
    request: {
      query: "defeito",
      categories: [],
      location: "estado-sp",
      olxFilters: { advertiser: "private", sort: "recent", maxPrice: 1000 },
      resultLimit: 50,
      filters,
    },
  },
  {
    name: "Peças de hardware, SP, defeito R$ 100-500",
    request: {
      query: "defeito",
      categories: ["pecas-de-hardware"],
      location: "estado-sp",
      olxFilters: { advertiser: "private", sort: "recent", minPrice: 100, maxPrice: 500 },
      resultLimit: 50,
      filters,
    },
  },
  {
    name: "Placas de vídeo, SP, rtx",
    request: {
      query: "rtx",
      categories: ["placas-de-video"],
      location: "estado-sp",
      olxFilters: { advertiser: "both", sort: "price_asc", maxPrice: 2000 },
      resultLimit: 50,
      filters,
    },
  },
  {
    name: "Processadores, SP, ryzen, particular",
    request: {
      query: "ryzen",
      categories: ["processadores"],
      location: "estado-sp",
      olxFilters: { advertiser: "private", sort: "recent" },
      resultLimit: 50,
      filters,
    },
  },
  {
    name: "Memória RAM, Brasil, ddr4",
    request: {
      query: "ddr4",
      categories: ["memoria-ram"],
      location: "brasil",
      olxFilters: { advertiser: "both", sort: "recent", maxPrice: 400 },
      resultLimit: 50,
      filters,
    },
  },
];

for (const pipeline of pipelines) {
  const url = buildSearchUrls(pipeline.request, 1).urls[0] ?? "";
  console.log(JSON.stringify({ name: pipeline.name, url, instruction: "Abra o link no navegador para consultar a OLX manualmente." }));
}

process.exit(0);
