const STORAGE_KEY = "hh-access";

export function accessHeader(): Record<string, string> {
  const code = sessionStorage.getItem(STORAGE_KEY);
  return code ? { "x-hh-access": code } : {};
}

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
  await verifyAccess(code);
}

export async function verifyAccess(code: string): Promise<void> {
  const response = await fetch("/api/olx", { headers: { "x-hh-access": code } });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Senha incorreta.");
}
