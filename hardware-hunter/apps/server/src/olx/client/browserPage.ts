import { chromium, type Browser, type BrowserContext } from "playwright-core";
import { delay } from "../../utils/guards";
import { logger } from "../../utils/logger";
import { OlxRefusedError } from "./errors";

const CHANNELS = ["chrome", "msedge"] as const;
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

let browserPromise: Promise<{ browser: Browser; context: BrowserContext }> | null = null;
let queue: Promise<unknown> = Promise.resolve();

export function readPageInBrowser(url: string): Promise<string> {
  const job = queue.then(() => openListing(url));
  queue = job.then(
    () => undefined,
    () => undefined,
  );
  return job;
}

async function session(): Promise<{ browser: Browser; context: BrowserContext }> {
  if (!browserPromise) browserPromise = startBrowser();
  return browserPromise;
}

async function startBrowser(): Promise<{ browser: Browser; context: BrowserContext }> {
  let lastError: unknown;
  for (const channel of CHANNELS) {
    try {
      const browser = await chromium.launch({
        channel,
        headless: true,
        ignoreDefaultArgs: ["--enable-automation"],
        args: ["--disable-blink-features=AutomationControlled"],
      });
      const context = await browser.newContext({
        locale: "pt-BR",
        userAgent: USER_AGENT,
        viewport: { width: 1366, height: 900 },
      });
      context.setDefaultNavigationTimeout(30_000);
      logger.info("listagem lida no navegador local sem abrir janela", channel);
      return { browser, context };
    } catch (error) {
      lastError = error;
      logger.warn("navegador indisponível", channel, error instanceof Error ? error.message : error);
    }
  }
  browserPromise = null;
  throw lastError instanceof Error ? lastError : new Error("Chrome ou Edge não encontrado.");
}

async function openListing(url: string): Promise<string> {
  const { context } = await session();
  const page = await context.newPage();
  try {
    await delay(700 + Math.floor(Math.random() * 800));
    const response = await page.goto(url, { waitUntil: "domcontentloaded" });
    const status = response?.status() ?? 0;
    if (status === 403 || status === 429) throw new OlxRefusedError();

    await page.waitForSelector("section.olx-adcard .olx-adcard__location", { timeout: 12_000 }).catch(() => undefined);

    const html = await page.content();
    const title = await page.title();
    if (isChallenge(title, html)) throw new OlxRefusedError();
    return html;
  } finally {
    await page.close().catch(() => undefined);
  }
}

function isChallenge(title: string, html: string): boolean {
  const head = `${title}\n${html.slice(0, 2500)}`.toLowerCase();
  return head.includes("attention required") || head.includes("cf-browser-verification") || head.includes("just a moment");
}
