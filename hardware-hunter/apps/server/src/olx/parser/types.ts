import type { AdvertiserType } from "@shared/types";

export interface ParsedAd {
  externalId: string;
  title: string;
  price: number | null;
  url: string;
  imageUrl: string | null;
  city?: string;
  neighbourhood?: string;
  state?: string;
  advertiserType?: AdvertiserType;
  publishedAt?: string | null;
  rawText?: string;
}

export interface ParseContext {
  subcategory?: string;
}

export interface OlxParserStrategy {
  name: string;
  canParse(html: string): boolean;
  parse(html: string, context: ParseContext): ParsedAd[];
}

export interface ParseOutcome {
  ads: ParsedAd[];
  warning?: string;
}
