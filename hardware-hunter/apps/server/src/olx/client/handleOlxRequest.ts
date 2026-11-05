import type { ParsedAd } from "../parser/types";
import { OlxSearchPageParser } from "../parser/OlxSearchPageParser";
import { isRecord } from "../../utils/guards";
import { OlxRefusedError } from "./errors";

const TIMEOUT_MS = 8_000;
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const parser = new OlxSearchPageParser();

export interface OlxHttpResult {
  status: number;
  body: unknown;
}

export function assertOlxListingUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ListingUrlError("URL inválida.");
  }
  if (url.protocol !== "https:" || url.hostname !== "www.olx.com.br" || !url.pathname.startsWith("/informatica")) {
    throw new ListingUrlError("Só listagens de Informática da OLX são aceitas.");
  }
  url.hash = "";
  return url;
}

export async function fetchOlxListing(rawUrl: string): Promise<{ ads: ParsedAd[]; warning?: string }> {
  const url = assertOlxListingUrl(rawUrl);
  let response: Response;
  try {
    response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        accept: "text/html,application/xhtml+xml",
        "accept-language": "pt-BR,pt;q=0.9",
        "user-agent": USER_AGENT,
      },
    });
  } catch (error) {
    if (isTimeout(error)) throw new Error("A OLX não respondeu a tempo.");
    throw error instanceof Error ? error : new Error("Falha ao buscar a OLX.");
  }

  let finalHost = "";
  try {
    finalHost = new URL(response.url).hostname;
  } catch {
    finalHost = "";
  }
  if (finalHost !== "www.olx.com.br" || response.status === 403 || response.status === 429) throw new OlxRefusedError();
  if (!response.ok) throw new Error(`HTTP ${response.status} em ${url.href}`);

  const html = await response.text();
  if (isBlockPage(html)) throw new OlxRefusedError();
  return parser.parse(html);
}

export async function handleOlxHttp(input: {
  method: string;
  header: (name: string) => string | undefined;
  json: unknown;
}): Promise<OlxHttpResult> {
  const method = input.method.toUpperCase();
  if (method !== "GET" && method !== "POST") return { status: 405, body: { error: "Método não permitido." } };

  const denied = accessDenied(input.header("x-hh-access"));
  if (denied) return denied;
  if (method === "GET") return { status: 200, body: { ok: true } };

  const url = isRecord(input.json) && typeof input.json.url === "string" ? input.json.url : "";
  if (!url) return { status: 400, body: { error: "Informe a URL da listagem." } };

  try {
    return { status: 200, body: await fetchOlxListing(url) };
  } catch (error) {
    if (error instanceof ListingUrlError) return { status: 400, body: { error: error.message } };
    if (error instanceof OlxRefusedError) return { status: 403, body: { error: error.message } };
    return { status: 502, body: { error: error instanceof Error ? error.message : "Falha ao buscar a OLX." } };
  }
}

class ListingUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ListingUrlError";
  }
}

function accessDenied(given: string | undefined): OlxHttpResult | null {
  const expected = process.env.ACCESS_CODE;
  if (!expected) {
    if (process.env.VERCEL) return { status: 503, body: { error: "ACCESS_CODE não configurado." } };
    return null;
  }
  if (given !== expected) return { status: 401, body: { error: "Senha incorreta." } };
  return null;
}

function isTimeout(error: unknown): boolean {
  return error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError");
}

function isBlockPage(html: string): boolean {
  const head = html.slice(0, 2500).toLowerCase();
  return (
    head.includes("cf-browser-verification") ||
    head.includes("attention required") ||
    head.includes("acesso bloqueado") ||
    head.includes("just a moment")
  );
}
