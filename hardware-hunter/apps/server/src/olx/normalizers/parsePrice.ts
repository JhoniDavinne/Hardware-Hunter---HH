const PRICE_PATTERN = /R\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/i;

export function parsePrice(raw: string | number | null | undefined): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw !== "string") return null;
  const match = PRICE_PATTERN.exec(raw);
  const reais = match?.[1];
  if (!reais) return null;
  const whole = reais.replace(/\./g, "");
  const cents = match[2];
  const numeric = cents ? Number(`${whole}.${cents}`) : Number(whole);
  return Number.isFinite(numeric) ? numeric : null;
}
