export function matchesPriceRange(price: number | null, min: number | null, max: number | null): boolean {
  if (min == null && max == null) return true;
  if (price == null || !Number.isFinite(price)) return false;
  if (min != null && price < min) return false;
  if (max != null && price > max) return false;
  return true;
}
