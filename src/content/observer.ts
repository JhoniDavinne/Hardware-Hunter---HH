import { collectAdCards, findAdCard, isOlxAdHref, OLX_SELECTORS } from "./selectors";

const DEBOUNCE_MS = 150;

export function createListingObserver(onCards: (cards: HTMLElement[]) => void): MutationObserver {
  const pending = new Set<HTMLElement>();
  let timer = 0;

  const flush = (): void => {
    const nodes = [...pending];
    pending.clear();
    const cards = new Set<HTMLElement>();

    for (const node of nodes) {
      if (!node.isConnected) continue;
      for (const card of cardsFromAddedNode(node)) cards.add(card);
    }

    if (cards.size > 0) onCards([...cards]);
  };

  return new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (isOwnNode(mutation.target)) continue;

      for (const added of mutation.addedNodes) {
        if (!(added instanceof HTMLElement) || isOwnNode(added)) continue;
        pending.add(added);
      }
    }

    if (pending.size === 0) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(flush, DEBOUNCE_MS);
  });
}

function cardsFromAddedNode(node: HTMLElement): HTMLElement[] {
  const found = collectAdCards(node);
  if (found.length > 0) return found;

  const primary = node.closest(OLX_SELECTORS.adCard);
  if (primary instanceof HTMLElement && primary.dataset.olxHunterProcessed !== "true") {
    return [primary];
  }

  const link = node.closest("a[href]");
  if (link instanceof HTMLAnchorElement && isOlxAdHref(link.href)) {
    const card = findAdCard(link);
    if (card && card.dataset.olxHunterProcessed !== "true") return [card];
  }

  return [];
}

function isOwnNode(node: Node): boolean {
  return node instanceof Element && Boolean(node.closest(".olx-hunter-badge"));
}
