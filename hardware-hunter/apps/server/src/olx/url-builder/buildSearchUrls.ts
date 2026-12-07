import type { OlxFilters, SearchRequest, UrlPreview } from "@shared/types";
import { OLX_ADVERTISER } from "../config/params.ts";
import { resolveLocation } from "../config/locations.ts";
import { OlxUrlBuilder } from "./OlxUrlBuilder.ts";

export function resolveBenefit(filters: OlxFilters): { value: number | null; notice?: string } {
  const values = [filters.benefit, ...(filters.benefits ?? [])].filter(
    (value): value is number => typeof value === "number" && value >= 1 && value <= 4,
  );
  const unique = [...new Set(values)];
  const first = unique[0];
  if (first === undefined) return { value: null };
  if (unique.length === 1) return { value: first };
  return {
    value: first,
    notice: "A OLX recebe um benefício por vez. A busca usou o primeiro marcado.",
  };
}

export function buildSearchUrls(request: SearchRequest, page = 1): UrlPreview {
  const location = resolveLocation(request.location);
  if (!location) throw new Error("Local inválido.");

  const benefit = resolveBenefit(request.olxFilters);
  const advertiser = OLX_ADVERTISER[request.olxFilters.advertiser];
  const builder = new OlxUrlBuilder()
    .location(location.slug)
    .query(request.query)
    .sort(request.olxFilters.sort)
    .advertiser(advertiser)
    .price(request.olxFilters.minPrice, request.olxFilters.maxPrice)
    .page(page);

  if (benefit.value) builder.olxBenefit(benefit.value);

  const urls = [builder.build()];
  return benefit.notice ? { urls, notice: benefit.notice } : { urls };
}
