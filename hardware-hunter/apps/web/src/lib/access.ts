import { api } from "./api";

const STORAGE_KEY = "hh-access";

export function rememberAccess(code: string): void {
  sessionStorage.setItem(STORAGE_KEY, code);
}

export function forgetAccess(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}

export function hasAccess(): boolean {
  return sessionStorage.getItem(STORAGE_KEY) != null;
}

export async function verifyStoredAccess(): Promise<void> {
  const code = sessionStorage.getItem(STORAGE_KEY);
  if (!code) throw new Error("Senha incorreta.");
  await api.verifyAccess(code);
}

export async function verifyAccess(code: string): Promise<void> {
  await api.verifyAccess(code);
}
