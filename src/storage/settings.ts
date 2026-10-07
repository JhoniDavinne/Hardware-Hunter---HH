import type { FilterSettings } from "../domain/FilterSettings";
import { createDefaultSettings } from "../rules/presets";
import { parseUserNumber } from "../utils/money";
import { parseKeywordList } from "./keywords";

export const SETTINGS_KEY = "olxHunterSettings";

interface StoredSettings extends Omit<FilterSettings, "minPrice" | "maxPrice"> {
  minPrice: number | null;
  maxPrice: number | null;
}

export async function loadSettings(): Promise<FilterSettings> {
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  if (!(SETTINGS_KEY in stored)) return createDefaultSettings();
  return sanitizeSettings(stored[SETTINGS_KEY]);
}

export async function saveSettings(settings: FilterSettings): Promise<FilterSettings> {
  const clean = sanitizeSettings(settings);
  await chrome.storage.local.set({ [SETTINGS_KEY]: toStored(clean) });
  return clean;
}

export function sanitizeSettings(value: unknown): FilterSettings {
  const defaults = createDefaultSettings();
  if (!isRecord(value)) return defaults;

  const minPrice = readOptionalNumber(value.minPrice);
  const maxPrice = readOptionalNumber(value.maxPrice);
  const minScore = readOptionalNumber(value.minScore);

  return {
    enabled: typeof value.enabled === "boolean" ? value.enabled : defaults.enabled,
    presetId: readPresetId(value.presetId, defaults.presetId),
    desiredKeywords: readKeywords(value.desiredKeywords, defaults.desiredKeywords),
    opportunityKeywords: readKeywords(value.opportunityKeywords, defaults.opportunityKeywords),
    forbiddenKeywords: readKeywords(value.forbiddenKeywords, defaults.forbiddenKeywords),
    ...(minPrice !== undefined ? { minPrice } : {}),
    ...(maxPrice !== undefined ? { maxPrice } : {}),
    minScore: minScore ?? defaults.minScore,
    hideIrrelevant: typeof value.hideIrrelevant === "boolean" ? value.hideIrrelevant : defaults.hideIrrelevant,
    showScore: typeof value.showScore === "boolean" ? value.showScore : defaults.showScore,
    showReasons: typeof value.showReasons === "boolean" ? value.showReasons : defaults.showReasons,
  };
}

export function serializeSettings(settings: FilterSettings): string {
  return JSON.stringify(toStored(sanitizeSettings(settings)));
}

function toStored(settings: FilterSettings): StoredSettings {
  return {
    enabled: settings.enabled,
    presetId: settings.presetId,
    desiredKeywords: settings.desiredKeywords,
    opportunityKeywords: settings.opportunityKeywords,
    forbiddenKeywords: settings.forbiddenKeywords,
    minPrice: settings.minPrice ?? null,
    maxPrice: settings.maxPrice ?? null,
    minScore: settings.minScore,
    hideIrrelevant: settings.hideIrrelevant,
    showScore: settings.showScore,
    showReasons: settings.showReasons,
  };
}

function readKeywords(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return [...fallback];
  const parsed = parseKeywordList(value.filter((item): item is string => typeof item === "string").join("\n"));
  return parsed;
}

function readPresetId(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed || fallback;
}

function readOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") return parseUserNumber(value);
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
