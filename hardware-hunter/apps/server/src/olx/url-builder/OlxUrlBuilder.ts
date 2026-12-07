import type { OlxSort } from "@shared/types";
import { OLX_ORIGIN, OLX_PARAMS, OLX_ROOT_CATEGORY, OLX_SORT } from "../config/params.ts";

export class OlxUrlBuilder {
  private root = OLX_ROOT_CATEGORY;
  private subcategorySlug?: string;
  private locationSlug?: string;
  private queryText?: string;
  private benefitValue?: number;
  private advertiserValue?: "p" | "c";
  private sortValue: OlxSort = "relevant";
  private minPriceValue?: number;
  private maxPriceValue?: number;
  private pageNumber?: number;

  category(slug: string): this {
    this.root = slug;
    return this;
  }

  subcategory(slug: string): this {
    this.subcategorySlug = slug;
    return this;
  }

  location(slug: string): this {
    this.locationSlug = slug;
    return this;
  }

  query(value: string): this {
    this.queryText = value;
    return this;
  }

  olxBenefit(value: number): this {
    this.benefitValue = value;
    return this;
  }

  advertiser(value: "" | "p" | "c"): this {
    if (value === "p" || value === "c") this.advertiserValue = value;
    return this;
  }

  sort(value: OlxSort): this {
    this.sortValue = value;
    return this;
  }

  price(min?: number | null, max?: number | null): this {
    if (typeof min === "number" && Number.isFinite(min)) this.minPriceValue = min;
    if (typeof max === "number" && Number.isFinite(max)) this.maxPriceValue = max;
    return this;
  }

  page(value: number): this {
    this.pageNumber = value;
    return this;
  }

  build(): string {
    const segments = [this.root];
    if (this.subcategorySlug) segments.push(this.subcategorySlug);
    if (this.locationSlug) segments.push(this.locationSlug);

    const params = new URLSearchParams();
    const query = this.queryText?.trim();
    if (query) params.set(OLX_PARAMS.query, query);
    if (this.benefitValue) params.set(OLX_PARAMS.benefit, String(this.benefitValue));
    if (this.advertiserValue) params.set(OLX_PARAMS.advertiser, this.advertiserValue);

    const sortParams = OLX_SORT[this.sortValue];
    for (const [key, value] of Object.entries(sortParams)) params.set(key, value);

    if (this.minPriceValue != null) params.set(OLX_PARAMS.minPrice, String(Math.round(this.minPriceValue)));
    if (this.maxPriceValue != null) params.set(OLX_PARAMS.maxPrice, String(Math.round(this.maxPriceValue)));
    if (this.pageNumber && this.pageNumber >= 1) params.set(OLX_PARAMS.page, String(this.pageNumber));

    const path = `${OLX_ORIGIN}/${segments.join("/")}`;
    const queryString = params.toString();
    return queryString ? `${path}?${queryString}` : path;
  }
}
