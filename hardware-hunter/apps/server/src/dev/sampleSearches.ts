import type { SearchRequest } from "@shared/types";
import { OlxHttpClient } from "../olx/client/OlxHttpClient.ts";
import { OlxSearchPageParser } from "../olx/parser/OlxSearchPageParser.ts";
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

const client = new OlxHttpClient();
const parser = new OlxSearchPageParser();

for (const pipeline of pipelines) {
  const url = buildSearchUrls(pipeline.request, 1).urls[0] ?? "";
  try {
    const html = await client.get(url);
    const parsed = parser.parse(html);
    const sample = parsed.ads.slice(0, 3).map((ad) => ({ title: ad.title, price: ad.price }));
    console.log(JSON.stringify({ name: pipeline.name, url, ads: parsed.ads.length, warning: parsed.warning ?? null, sample }));
  } catch (error) {
    console.log(JSON.stringify({ name: pipeline.name, url, error: error instanceof Error ? error.message : String(error) }));
  }
}

process.exit(0);
