import type { AdvertiserType } from "@shared/types";
import { isRecord } from "../../utils/guards.ts";
import { parsePrice } from "../normalizers/parsePrice.ts";
import { extractOlxAdvertisementId, isOlxAdUrl, normalizeListingUrl } from "../normalizers/urls.ts";
import type { ParsedAd } from "./types.ts";

export function mapLooseRecord(record: Record<string, unknown>): ParsedAd | null {
  const title = firstString(record, ["subject", "title", "name"]);
  const href = firstString(record, ["url", "friendlyUrl", "adUrl", "link", "canonicalUrl"]);
  if (!title || !href) return null;

  let absolute: string;
  try {
    absolute = normalizeListingUrl(href);
  } catch {
    return null;
  }

  const listId = record.listId ?? record.adId ?? record.id;
  const externalId =
    typeof listId === "number" || (typeof listId === "string" && /^\d{6,}$/.test(listId))
      ? String(listId)
      : extractOlxAdvertisementId(absolute);

  if (!isOlxAdUrl(absolute) && externalId.startsWith("url:")) return null;

  const description = firstString(record, ["description", "body"]);
  const location = readLocation(record.location ?? record.locationDetails);
  const imageUrl = readImage(record);
  const price = parsePrice(
    (record.priceValue as string | number | undefined) ??
      (record.price as string | number | undefined) ??
      firstString(record, ["priceLabel"]),
  );

  return {
    externalId,
    title: title.replace(/\s+/g, " ").trim(),
    price,
    url: absolute,
    imageUrl,
    ...(location.city ? { city: location.city } : {}),
    ...(location.neighbourhood ? { neighbourhood: location.neighbourhood } : {}),
    ...(location.state ? { state: location.state } : {}),
    advertiserType: readAdvertiser(record),
    publishedAt: readPublishedAt(record),
    rawText: [title, description, location.city, location.neighbourhood, location.state].filter(Boolean).join(" "),
  };
}

export function looksLikeAd(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  const title = firstString(value, ["subject", "title", "name"]);
  const href = firstString(value, ["url", "friendlyUrl", "adUrl", "link"]);
  return Boolean(title && href);
}

function firstString(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function readImage(record: Record<string, unknown>): string | null {
  const direct = firstString(record, ["image", "imageUrl", "thumbnail", "thumbnailUrl", "picture"]);
  if (direct) return absoluteImage(direct);

  for (const key of ["images", "imageMedias", "pictures", "photos"]) {
    const images = record[key];
    if (!Array.isArray(images) || images.length === 0) continue;
    const first = images[0];
    if (typeof first === "string") return absoluteImage(first);
    if (!isRecord(first)) continue;
    const nested = firstString(first, ["original", "webp", "medium", "small", "url", "src", "thumbnail"]);
    if (nested) return absoluteImage(nested);
  }

  return null;
}

function absoluteImage(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  try {
    return new URL(trimmed, "https://img.olx.com.br").toString();
  } catch {
    return trimmed;
  }
}

function readLocation(value: unknown): { city?: string; neighbourhood?: string; state?: string } {
  if (typeof value === "string" && value.trim()) return splitLocationLabel(value);
  if (!isRecord(value)) return {};
  const city = firstString(value, ["municipality", "city"]);
  const neighbourhood = firstString(value, ["neighbourhood", "neighborhood", "bairro", "district"]);
  const state = firstString(value, ["uf", "state", "stateCode"]);
  const label = firstString(value, ["label", "name"]);
  const fromLabel = label ? splitLocationLabel(label) : {};
  return {
    ...(city || fromLabel.city ? { city: city ?? fromLabel.city } : {}),
    ...(neighbourhood || fromLabel.neighbourhood ? { neighbourhood: neighbourhood ?? fromLabel.neighbourhood } : {}),
    ...(state ? { state: state.toUpperCase() } : {}),
  };
}

function splitLocationLabel(value: string): { city?: string; neighbourhood?: string } {
  const parts = value.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) return { city: parts[0], neighbourhood: parts.slice(1).join(", ") };
  if (parts.length === 1) return { city: parts[0] };
  return {};
}

function readPublishedAt(record: Record<string, unknown>): string | null {
  for (const key of ["date", "publishedAt", "origListTime", "listTime", "createdAt"]) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      const milliseconds = value < 1_000_000_000_000 ? value * 1000 : value;
      return new Date(milliseconds).toISOString();
    }
    if (typeof value === "string" && value.trim()) {
      const parsed = Date.parse(value);
      return Number.isFinite(parsed) ? new Date(parsed).toISOString() : value.trim();
    }
  }
  return null;
}

function readAdvertiser(record: Record<string, unknown>): AdvertiserType {
  if (record.professionalAd === true || record.isProfessional === true) return "professional";
  if (record.professionalAd === false) return "private";
  return "unknown";
}
