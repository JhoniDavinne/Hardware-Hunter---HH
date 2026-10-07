import type { Ad } from "../domain/Ad";
import { parsePrice } from "../utils/money";
import { logDebug } from "../utils/logger";
import { extractOlxAdId, isOlxAdHref, OLX_SELECTORS } from "./selectors";

const MAX_RAW_TEXT = 4000;
const MAX_TITLE = 300;

export function parseAdCard(card: HTMLElement): Ad | null {
  try {
    const links = [...card.querySelectorAll("a[href]")].filter(
      (link): link is HTMLAnchorElement => link instanceof HTMLAnchorElement && isOlxAdHref(link.href),
    );
    if (links.length > 3) return null;

    const link = links[0];
    const title = readTitle(card, link);
    if (!title) return null;

    const rawText = (card.innerText || title).replace(/\s+/g, " ").trim().slice(0, MAX_RAW_TEXT);
    if (!rawText) return null;

    const priceText = readText(card, OLX_SELECTORS.price);
    const price = parsePrice(priceText ?? rawText);
    const location = readLocation(card);
    const url = link?.href;
    const id = url ? extractOlxAdId(url) : undefined;

    return {
      ...(id ? { id } : {}),
      title,
      ...(price !== undefined ? { price } : {}),
      ...(location ? { location } : {}),
      ...(url ? { url } : {}),
      rawText,
    };
  } catch (error) {
    logDebug("card ignorado", error);
    return null;
  }
}

function readTitle(card: HTMLElement, link: HTMLAnchorElement | undefined): string {
  const heading = clean(card.querySelector(OLX_SELECTORS.title)?.textContent);
  if (heading) return heading.slice(0, MAX_TITLE);

  const fromLink = clean(link?.getAttribute("title") ?? link?.textContent);
  return fromLink ? fromLink.slice(0, MAX_TITLE) : "";
}

function readLocation(card: HTMLElement): string | undefined {
  const location = readText(card, OLX_SELECTORS.location);
  if (!location || location.length > 80) return undefined;
  return location;
}

function readText(card: HTMLElement, selector: string): string | undefined {
  return clean(card.querySelector(selector)?.textContent);
}

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}
