import type { OlxRequestPolicy } from "../config/policy.ts";
import { DEFAULT_OLX_POLICY } from "../config/policy.ts";
import { logger } from "../../utils/logger.ts";
import { delay } from "../../utils/guards.ts";
import { readPageInBrowser } from "./browserPage.ts";
import { OlxRefusedError } from "./errors.ts";

export { OlxRefusedError };

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

export class OlxHttpClient {
  private readonly policy: OlxRequestPolicy;
  private readonly fetchImpl: typeof fetch;

  constructor(policy: OlxRequestPolicy = DEFAULT_OLX_POLICY, fetchImpl: typeof fetch = fetch) {
    this.policy = policy;
    this.fetchImpl = fetchImpl;
  }

  async get(url: string): Promise<string> {
    if (preferBrowser) return readPageInBrowser(url);
    try {
      return await this.getByHttp(url);
    } catch (error) {
      if (!(error instanceof OlxRefusedError)) throw error;
      preferBrowser = true;
      logger.warn("o HTTP foi recusado; a listagem segue no Chrome ou Edge instalado");
      return readPageInBrowser(url);
    }
  }

  private async getByHttp(url: string): Promise<string> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.policy.retryCount; attempt += 1) {
      try {
        const response = await this.fetchImpl(url, {
          redirect: "follow",
          signal: AbortSignal.timeout(this.policy.timeoutMs),
          headers: {
            accept: "text/html,application/xhtml+xml",
            "accept-language": "pt-BR,pt;q=0.9",
            "user-agent": USER_AGENT,
          },
        });

        if (response.status === 403 || response.status === 429) {
          logger.warn("OLX recusou", response.status, url);
          throw new OlxRefusedError();
        }
        if (!response.ok) throw new Error(`HTTP ${response.status} em ${url}`);

        const html = await response.text();
        if (isBlockPage(html)) {
          logger.warn("OLX retornou página de bloqueio", response.status, url);
          throw new OlxRefusedError();
        }
        return html;
      } catch (error) {
        if (error instanceof OlxRefusedError) throw error;
        lastError = error;
        logger.warn("falha ao buscar página", url, error instanceof Error ? error.message : error);
        if (attempt < this.policy.retryCount) await delay(this.policy.retryDelayMs * (attempt + 1));
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Falha ao buscar a OLX.");
  }
}

let preferBrowser = false;

function isBlockPage(html: string): boolean {
  const head = html.slice(0, 2500).toLowerCase();
  return (
    head.includes("cf-browser-verification") ||
    head.includes("attention required") ||
    head.includes("acesso bloqueado") ||
    head.includes("just a moment")
  );
}
