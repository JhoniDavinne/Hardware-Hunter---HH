export const APPLY_SETTINGS_MESSAGE = "OLX_HUNTER_APPLY_SETTINGS";

export interface ApplySettingsMessage {
  type: typeof APPLY_SETTINGS_MESSAGE;
  settings: unknown;
}

export function isApplySettingsMessage(value: unknown): value is ApplySettingsMessage {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { type?: unknown };
  return candidate.type === APPLY_SETTINGS_MESSAGE;
}
