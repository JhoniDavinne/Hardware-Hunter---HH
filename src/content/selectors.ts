// Seletores da listagem OLX. O card estável observado em 2026 é section.olx-adcard.
// Se a classe sumir, a coleta cai para links de anúncio (slug terminado em -ID)
// e sobe até o ancestral que contém um único anúncio.
export const OLX_SELECTORS = {
  adCard: "section.olx-adcard",
  adLink: "a[href]",
  title: "h2.olx-adcard__title, h2",
  price: ".olx-adcard__price, [class*='price' i]",
  location: ".olx-adcard__location, [class*='location' i]",
} as const;

const AD_PATH = /[-/]\d{6,}\/?$/;

export function isOlxHost(hostname: string): boolean {
  return /(^|\.)olx\.com\.br$/i.test(hostname);
}

export function isOlxAdHref(href: string): boolean {
  try {
    const url = new URL(href, "https://www.olx.com.br");
    return isOlxHost(url.hostname) && AD_PATH.test(url.pathname);
  } catch {
    return false;
  }
}

export function extractOlxAdId(href: string): string | undefined {
  try {
    const url = new URL(href, "https://www.olx.com.br");
    const match = url.pathname.match(/(\d{6,})\/?$/);
    return match?.[1];
  } catch {
    return undefined;
  }
}

export interface CollectOptions {
  includeProcessed?: boolean;
}

export function collectAdCards(root: ParentNode, options?: CollectOptions): HTMLElement[] {
  const includeProcessed = options?.includeProcessed ?? false;
  const cards = new Set<HTMLElement>();
  const primary = queryAll(root, OLX_SELECTORS.adCard);

  if (root instanceof HTMLElement && root.matches(OLX_SELECTORS.adCard)) {
    primary.unshift(root);
  }

  for (const card of primary) {
    if (countAdLinks(card) > 3) continue;
    if (isPending(card, includeProcessed)) cards.add(card);
  }

  if (cards.size > 0) return [...cards];

  for (const link of queryAll(root, OLX_SELECTORS.adLink)) {
    if (!(link instanceof HTMLAnchorElement) || !isOlxAdHref(link.href)) continue;
    const card = findAdCard(link);
    if (!card || countAdLinks(card) > 3) continue;
    if (isPending(card, includeProcessed)) cards.add(card);
  }

  return [...cards];
}

export function findAdCard(link: HTMLAnchorElement): HTMLElement | null {
  const primary = link.closest(OLX_SELECTORS.adCard);
  if (primary instanceof HTMLElement && countAdLinks(primary) <= 3) return primary;

  let node: HTMLElement | null = link;
  let candidate: HTMLElement | null = null;

  while (node && node !== document.body && node !== document.documentElement) {
    if (countAdLinks(node) !== 1) break;
    candidate = node;
    node = node.parentElement;
  }

  return candidate;
}

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  if (!("querySelectorAll" in root)) return [];
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

function isPending(card: HTMLElement, includeProcessed: boolean): boolean {
  if (!card.isConnected) return false;
  if (includeProcessed) return true;
  return card.dataset.olxHunterProcessed !== "true";
}

function countAdLinks(node: HTMLElement): number {
  let count = 0;
  if (node instanceof HTMLAnchorElement && isOlxAdHref(node.href)) count += 1;

  for (const anchor of node.querySelectorAll("a[href]")) {
    if (!(anchor instanceof HTMLAnchorElement) || !isOlxAdHref(anchor.href)) continue;
    count += 1;
    if (count > 3) return count;
  }

  return count;
}
