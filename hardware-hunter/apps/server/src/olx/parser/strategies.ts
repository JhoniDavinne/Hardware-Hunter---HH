import { load } from "cheerio";
import { isRecord } from "../../utils/guards.ts";
import { parsePrice } from "../normalizers/parsePrice.ts";
import { extractOlxAdvertisementId, isOlxAdUrl, normalizeListingUrl } from "../normalizers/urls.ts";
import { OLX_SELECTORS } from "../selectors/selectors.ts";
import { looksLikeAd, mapLooseRecord } from "./mapRecord.ts";
import type { OlxParserStrategy, ParsedAd } from "./types.ts";

export const nextDataStrategy: OlxParserStrategy = {
  name: "next-data",
  canParse: (html) => html.includes("__NEXT_DATA__"),
  parse: (html) => {
    const raw = readNextData(html);
    if (!raw) return [];
    try {
      return dedupeParsed(collectBestAds(JSON.parse(raw) as unknown).map(mapLooseRecord).filter((ad): ad is ParsedAd => ad !== null));
    } catch {
      return [];
    }
  },
};

export const jsonLdStrategy: OlxParserStrategy = {
  name: "json-ld",
  canParse: (html) => html.includes("application/ld+json"),
  parse: (html) => {
    const $ = load(html);
    const ads: ParsedAd[] = [];
    $(OLX_SELECTORS.jsonLd).each((_, element) => {
      const raw = $(element).text();
      if (!raw) return;
      try {
        collectJsonLd(JSON.parse(raw) as unknown, ads);
      } catch {
        // Um bloco JSON-LD inválido não invalida os demais.
      }
    });
    return dedupeParsed(ads);
  },
};

export const domStrategy: OlxParserStrategy = {
  name: "dom",
  canParse: (html) => html.includes("<a"),
  parse: (html) => {
    const $ = load(html);
    const ads: ParsedAd[] = [];
    $(OLX_SELECTORS.adLink).each((_, element) => {
      const href = $(element).attr("href");
      if (!href || !isOlxAdUrl(href)) return;
      const url = normalizeListingUrl(href);
      const primary = $(element).closest("section.olx-adcard");
      const card = primary.length > 0 ? primary : $(element).closest(OLX_SELECTORS.card);
      const scope = card.length > 0 ? card : $(element).parent();
      const title = clean($(element).text()) || clean(scope.find("h2").first().text());
      if (!title || title.length < 4) return;
      const imageNode = scope.find(OLX_SELECTORS.image).first();
      const image =
        imageNode.attr("src") ??
        imageNode.attr("data-src") ??
        imageNode.attr("data-lazy") ??
        imageNode.attr("srcset")?.split(/\s*,\s*/)[0]?.split(/\s+/)[0] ??
        null;
      const text = clean(scope.text());
      const place = placeFromCard(clean(scope.find(".olx-adcard__location").first().text()), text);
      const posted = postedFromCard(clean(scope.find(".olx-adcard__date").first().text()), text);
      ads.push({
        externalId: extractOlxAdvertisementId(url),
        title,
        price: parsePrice(text),
        url,
        imageUrl: image ? absoluteImageUrl(image) : null,
        ...(place.city ? { city: place.city } : {}),
        ...(place.neighbourhood ? { neighbourhood: place.neighbourhood } : {}),
        ...(posted ? { publishedAt: posted } : {}),
        rawText: text || title,
      });
    });
    return dedupeParsed(ads);
  },
};

export const heuristicStrategy: OlxParserStrategy = {
  name: "heuristic",
  canParse: () => true,
  parse: (html) => {
    const ads: ParsedAd[] = [];
    const pattern = /https?:\/\/(?:[\w-]+\.)?olx\.com\.br\/[^\s"'<>]*\d{6,}/gi;
    for (const match of html.matchAll(pattern)) {
      const found = match[0];
      if (!found || !isOlxAdUrl(found)) continue;
      const url = normalizeListingUrl(found.replace(/\\u002F/g, "/"));
      ads.push({
        externalId: extractOlxAdvertisementId(url),
        title: titleFromUrl(url),
        price: null,
        url,
        imageUrl: null,
        rawText: titleFromUrl(url),
      });
    }
    return dedupeParsed(ads);
  },
};

export const parserStrategies: OlxParserStrategy[] = [
  nextDataStrategy,
  jsonLdStrategy,
  domStrategy,
  heuristicStrategy,
];

function readNextData(html: string): string | null {
  const $ = load(html);
  const fromDom = $(OLX_SELECTORS.nextData).first().text();
  if (fromDom.trim()) return fromDom;
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  return match?.[1] ?? null;
}

function collectBestAds(root: unknown): Record<string, unknown>[] {
  let best: Record<string, unknown>[] = [];
  let visits = 0;

  const walk = (node: unknown, depth: number): void => {
    if (visits > 20_000 || depth > 10) return;
    visits += 1;
    if (Array.isArray(node)) {
      const records = node.filter(looksLikeAd);
      if (records.length >= 1 && records.length >= node.length / 2 && records.length > best.length) {
        best = records;
      }
      for (const item of node) walk(item, depth + 1);
      return;
    }
    if (!isRecord(node)) return;
    for (const value of Object.values(node)) walk(value, depth + 1);
  };

  walk(root, 0);
  return best;
}

function collectJsonLd(node: unknown, ads: ParsedAd[]): void {
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLd(item, ads);
    return;
  }
  if (!isRecord(node)) return;
  const type = String(node["@type"] ?? "");
  if (type === "ItemList" && Array.isArray(node.itemListElement)) {
    for (const entry of node.itemListElement) collectJsonLd(entry, ads);
    return;
  }
  const item = isRecord(node.item) ? node.item : node;
  const itemType = String(item["@type"] ?? type);
  if (itemType === "Product" || itemType === "ListItem") {
    const mapped = mapLooseRecord(item);
    if (mapped) ads.push(mapped);
  }
}

function titleFromUrl(url: string): string {
  const slug = new URL(url).pathname.split("/").filter(Boolean).at(-1) ?? "anuncio";
  return slug
    .replace(/-\d{6,}$/, "")
    .replace(/-/g, " ")
    .trim();
}

export function enrichFromCards(html: string, ads: ParsedAd[]): ParsedAd[] {
  const $ = load(html);
  const cards = new Map<string, { location?: string; date?: string }>();
  const blocks = $("section.olx-adcard").length > 0 ? $("section.olx-adcard") : $(".olx-adcard__location-date");
  blocks.each((_, element) => {
    const block = $(element);
    const scope = block.is("section.olx-adcard") ? block : block.closest("section.olx-adcard, section, article, li");
    const href = scope.find("a[href]").toArray().map((link) => $(link).attr("href")).find((value) => value && isOlxAdUrl(value));
    if (!href) return;
    const text = clean(scope.text());
    const location = clean(scope.find(".olx-adcard__location").first().text()) || placeLabelFromText(text);
    const date = postedFromCard(clean(scope.find(".olx-adcard__date").first().text()), text) ?? undefined;
    cards.set(extractOlxAdvertisementId(href), {
      ...(location ? { location } : {}),
      ...(date ? { date } : {}),
    });
  });
  if (cards.size === 0) return ads;

  return ads.map((ad) => {
    const card = cards.get(ad.externalId);
    if (!card) return ad;
    const parsed = card.location ? splitCardLocation(card.location) : {};
    return {
      ...ad,
      ...(ad.city || !parsed.city ? {} : { city: parsed.city }),
      ...(ad.neighbourhood || !parsed.neighbourhood ? {} : { neighbourhood: parsed.neighbourhood }),
      ...(ad.publishedAt || !card.date ? {} : { publishedAt: card.date }),
    };
  });
}

function placeFromCard(locationText: string, text: string): { city?: string; neighbourhood?: string } {
  return splitCardLocation(locationText || placeLabelFromText(text));
}

function postedFromCard(dateText: string, text: string): string | null {
  if (dateText) return dateText;
  return text.match(POSTED_LABEL)?.[0] ?? null;
}

const POSTED_LABEL = /(?:Hoje|Ontem), \d{2}:\d{2}|\d{1,2} de (?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez), \d{2}:\d{2}/i;

function placeLabelFromText(text: string): string {
  const afterToday = text.match(/(?:Hoje|Ontem), \d{2}:\d{2}\s*([A-Za-zÀ-ÿ][^.]{1,80}?) - [A-Z]{2}/);
  if (afterToday?.[1]) return tidyPlace(afterToday[1].trim());

  const dated = text.match(POSTED_LABEL);
  if (!dated || dated.index === undefined) return "";
  const prefix = text.slice(Math.max(0, dated.index - 120), dated.index);
  return placeBeforeDate(prefix);
}

function placeBeforeDate(prefix: string): string {
  const comma = prefix.lastIndexOf(",");
  if (comma < 0) return "";
  const neighbourhood = prefix.slice(comma + 1).trim();
  if (!/^[\p{L}\s().'-]{2,60}$/u.test(neighbourhood)) return "";
  const words = prefix.slice(0, comma).trim().split(/\s+/);
  const cityWords: string[] = [];
  for (let index = words.length - 1; index >= 0 && cityWords.length < 4; index -= 1) {
    const word = words[index] ?? "";
    if (!/^[\p{L}'’.-]+$/u.test(word)) break;
    if (CONNECTORS.has(word.toLowerCase()) && cityWords.length > 0) {
      cityWords.unshift(word);
      continue;
    }
    if (!/^\p{Lu}/u.test(word) || !/\p{Ll}/u.test(word)) break;
    cityWords.unshift(word);
  }
  if (cityWords.length === 0) return "";
  return `${cityWords.join(" ").replace(/^Online\s+/i, "")}, ${neighbourhood}`;
}

const CONNECTORS = new Set(["de", "da", "do", "das", "dos", "e"]);

function tidyPlace(label: string): string {
  return placeBeforeDate(label) || label.replace(/^(?:sem juros|online|entrega fácil)\s+/i, "").trim();
}

function splitCardLocation(value: string): { city?: string; neighbourhood?: string } {
  const parts = value.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) return { city: parts[0], neighbourhood: parts.slice(1).join(", ") };
  if (parts.length === 1) return { city: parts[0] };
  return {};
}

function dedupeParsed(ads: ParsedAd[]): ParsedAd[] {
  const seen = new Set<string>();
  const unique: ParsedAd[] = [];
  for (const ad of ads) {
    if (seen.has(ad.externalId)) continue;
    seen.add(ad.externalId);
    unique.push(ad);
  }
  return unique.slice(0, 80);
}

function clean(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function absoluteImageUrl(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  try {
    return new URL(trimmed, "https://img.olx.com.br").toString();
  } catch {
    return trimmed;
  }
}
