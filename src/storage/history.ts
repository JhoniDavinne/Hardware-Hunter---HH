export const HISTORY_KEY = "olxHunterHistory";
export const HISTORY_LIMIT = 3000;

export interface SeenAdRecord {
  id: string;
  firstSeen: number;
  lastSeen: number;
}

export class HistoryStore {
  private readonly records = new Map<string, SeenAdRecord>();
  private dirty = false;
  private timer = 0;

  async load(): Promise<void> {
    const stored = await chrome.storage.local.get(HISTORY_KEY);
    const value = stored[HISTORY_KEY];
    if (!Array.isArray(value)) return;

    for (const item of value) {
      if (!isSeenAdRecord(item)) continue;
      this.records.set(item.id, item);
    }
  }

  see(id: string, now = Date.now()): boolean {
    const existing = this.records.get(id);
    if (existing) {
      existing.lastSeen = now;
      this.scheduleSave();
      return false;
    }

    this.records.set(id, { id, firstSeen: now, lastSeen: now });
    this.prune();
    this.scheduleSave();
    return true;
  }

  async flush(): Promise<void> {
    if (!this.dirty) return;
    this.dirty = false;
    window.clearTimeout(this.timer);
    await chrome.storage.local.set({
      [HISTORY_KEY]: [...this.records.values()],
    });
  }

  private scheduleSave(): void {
    this.dirty = true;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      void this.flush();
    }, 400);
  }

  private prune(): void {
    if (this.records.size <= HISTORY_LIMIT) return;

    const oldest = [...this.records.values()].sort((left, right) => left.lastSeen - right.lastSeen);
    const overflow = this.records.size - HISTORY_LIMIT;
    for (let index = 0; index < overflow; index += 1) {
      const id = oldest[index]?.id;
      if (id) this.records.delete(id);
    }
  }
}

function isSeenAdRecord(value: unknown): value is SeenAdRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as { id?: unknown; firstSeen?: unknown; lastSeen?: unknown };
  return typeof record.id === "string" && typeof record.firstSeen === "number" && typeof record.lastSeen === "number";
}
