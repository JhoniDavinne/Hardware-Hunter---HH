const PRICE_PATTERN = /R\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/i;

export function parsePrice(raw: string): number | undefined {
  const match = PRICE_PATTERN.exec(raw);
  const reais = match?.[1];
  if (!reais) return undefined;

  const whole = reais.replace(/\./g, "");
  const cents = match[2];
  const numeric = cents ? Number(`${whole}.${cents}`) : Number(whole);
  if (!Number.isFinite(numeric)) return undefined;
  return numeric;
}

export function parseUserNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  const cleaned = trimmed.replace(/[^\d,.-]/g, "");
  let numeric = cleaned;

  if (numeric.includes(",") && numeric.includes(".")) {
    numeric = numeric.replace(/\./g, "").replace(",", ".");
  } else if (numeric.includes(",")) {
    numeric = numeric.replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(numeric)) {
    numeric = numeric.replace(/\./g, "");
  }

  const value = Number(numeric);
  return Number.isFinite(value) ? value : undefined;
}
