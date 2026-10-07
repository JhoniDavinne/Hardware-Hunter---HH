import type { KeyboardEvent } from "react";

export function digitsFromInput(value: string): string {
  return value.replace(/\D/g, "");
}

export function numberOrNull(value: string): number | null {
  const digits = digitsFromInput(value);
  return digits === "" ? null : Number(digits);
}

export function numberOrZero(value: string): number {
  return numberOrNull(value) ?? 0;
}

export function displayNumber(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? String(Math.trunc(value)) : "";
}

export function blockNonDigits(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key.length === 1 && !/\d/.test(event.key)) event.preventDefault();
}
