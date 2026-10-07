import type { FilterSettings } from "../domain/FilterSettings";
import { APPLY_SETTINGS_MESSAGE, isApplySettingsMessage } from "../messages";
import { HistoryStore } from "../storage/history";
import { loadSettings, sanitizeSettings, serializeSettings, SETTINGS_KEY } from "../storage/settings";
import { logDebug } from "../utils/logger";
import { filterAd } from "./filter";
import { createListingObserver } from "./observer";
import { parseAdCard } from "./parser";
import { clearAdCard, renderAdCard } from "./renderer";
import { calculateScore } from "./scoring";
import { collectAdCards, isOlxHost } from "./selectors";

const MAX_PARSE_ATTEMPTS = 3;

export async function startHunter(): Promise<void> {
  if (!isOlxHost(window.location.hostname)) return;
  if (!document.body && document.readyState === "loading") {
    await new Promise<void>((resolve) => {
      document.addEventListener("DOMContentLoaded", () => resolve(), { once: true });
    });
  }
  if (!document.body) return;

  let session: HunterSession | null = null;
  let pendingSettings: FilterSettings | null = null;

  const apply = (settings: FilterSettings): void => {
    if (!session) {
      pendingSettings = settings;
      return;
    }
    session.applySettings(settings);
  };

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[SETTINGS_KEY]) return;
    apply(sanitizeSettings(changes[SETTINGS_KEY].newValue));
  });

  chrome.runtime.onMessage.addListener((message: unknown) => {
    if (!isApplySettingsMessage(message)) return;
    switch (message.type) {
      case APPLY_SETTINGS_MESSAGE:
        apply(sanitizeSettings(message.settings));
        break;
      default: {
        const unexpected: never = message.type;
        logDebug("mensagem inesperada", unexpected);
      }
    }
  });

  const history = new HistoryStore();
  const [settings] = await Promise.all([loadSettings(), history.load()]);
  session = new HunterSession(pendingSettings ?? settings, history);
  pendingSettings = null;
  session.process(collectAdCards(document));

  createListingObserver((cards) => {
    session?.process(cards);
  }).observe(document.body, { childList: true, subtree: true });

  logDebug("ativo", session.presetId);
}

class HunterSession {
  private settings: FilterSettings;
  private readonly seenCards = new Set<HTMLElement>();
  private readonly freshIds = new Set<string>();

  constructor(
    settings: FilterSettings,
    private readonly history: HistoryStore,
  ) {
    this.settings = settings;
  }

  get presetId(): string {
    return this.settings.presetId;
  }

  applySettings(settings: FilterSettings): void {
    if (serializeSettings(this.settings) === serializeSettings(settings)) return;
    this.settings = settings;
    if (!settings.enabled) {
      for (const card of this.seenCards) clearAdCard(card);
      return;
    }
    this.process(collectAdCards(document, { includeProcessed: true }));
  }

  process(cards: HTMLElement[]): void {
    for (const card of cards) {
      try {
        this.processCard(card);
      } catch (error) {
        logDebug("card ignorado", error);
      }
    }
    void this.history.flush();
  }

  private processCard(card: HTMLElement): void {
    if (!card.isConnected) {
      this.seenCards.delete(card);
      return;
    }

    const ad = parseAdCard(card);
    if (!ad) {
      this.rememberFailure(card);
      return;
    }

    this.seenCards.add(card);
    card.dataset.olxHunterProcessed = "true";
    delete card.dataset.olxHunterAttempts;

    if (!this.settings.enabled) {
      clearAdCard(card);
      return;
    }

    const score = calculateScore(ad, this.settings);
    const decision = filterAd(ad, this.settings, score);
    const identity = ad.id ?? ad.url;
    const isNew = identity ? this.rememberSighting(identity) : false;

    if (decision.hide) logDebug("oculto", ad.title, decision.reasons);

    renderAdCard(card, {
      score,
      hide: decision.hide,
      isNew,
      showScore: this.settings.showScore,
      showReasons: this.settings.showReasons,
    });
  }

  private rememberSighting(identity: string): boolean {
    if (this.history.see(identity)) this.freshIds.add(identity);
    return this.freshIds.has(identity);
  }

  private rememberFailure(card: HTMLElement): void {
    const attempts = Number(card.dataset.olxHunterAttempts ?? "0") + 1;
    card.dataset.olxHunterAttempts = String(attempts);
    if (attempts >= MAX_PARSE_ATTEMPTS) card.dataset.olxHunterProcessed = "true";
  }
}
