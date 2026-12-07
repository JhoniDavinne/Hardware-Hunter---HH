import { chromium, type Browser, type BrowserContext } from "playwright-core";
import { delay } from "../../utils/guards.ts";
import { logger } from "../../utils/logger.ts";
import { OlxRefusedError } from "./errors.ts";

const CHANNELS = process.platform === "win32" ? (["chrome", "msedge"] as const) : ([] as const);
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

let activeBrowser: Browser | null = null;
let launchTask: Promise<Browser> | null = null;
let queue: Promise<unknown> = Promise.resolve();

export function readPageInBrowser(url: string): Promise<string> {
  const job = queue.then(() => openListing(url));
  queue = job.then(
    () => undefined,
    () => undefined,
  );
  return job;
}

async function browser(): Promise<Browser> {
  if (activeBrowser?.isConnected()) return activeBrowser;
  activeBrowser = null;
  if (!launchTask) {
    launchTask = startBrowser()
      .then((launched) => {
        activeBrowser = launched;
        launched.on("disconnected", () => {
          if (activeBrowser === launched) activeBrowser = null;
        });
        return launched;
      })
      .finally(() => {
        launchTask = null;
      });
  }
  return launchTask;
}

async function startBrowser(): Promise<Browser> {
  let lastError: unknown;
  for (const channel of CHANNELS) {
    try {
      const launched = await chromium.launch({
        channel,
        headless: true,
        ignoreDefaultArgs: ["--enable-automation"],
        args: ["--disable-blink-features=AutomationControlled"],
      });
      logger.info("listagem lida no navegador local sem abrir janela", channel);
      return launched;
    } catch (error) {
      lastError = error;
      logger.warn("navegador indisponível", channel, error instanceof Error ? error.message : error);
    }
  }
  try {
    // Use the Playwright-managed Chromium when the machine has no branded browser.
    // This is the usual case in Linux/WSL and containerized deployments.
    const launched = await chromium.launch({
      headless: true,
      ignoreDefaultArgs: ["--enable-automation"],
      args: ["--disable-blink-features=AutomationControlled"],
    });
    logger.info("listagem lida no Chromium gerenciado pelo Playwright");
    return launched;
  } catch (error) {
    lastError = error;
  }

  const detail = lastError instanceof Error ? lastError.message : String(lastError ?? "");
  throw new Error(
    `Não foi possível iniciar Chrome, Edge ou Chromium. Instale o navegador com "npm run install:browser". ${detail}`,
    { cause: lastError },
  );
}

async function anonymousContext(attempt = 0): Promise<BrowserContext> {
  const current = await browser();
  try {
    const context = await current.newContext({
      locale: "pt-BR",
      userAgent: USER_AGENT,
      viewport: { width: 1366, height: 900 },
    });
    context.setDefaultNavigationTimeout(30_000);
    const cookies = await context.cookies();
    if (cookies.length > 0) throw new Error("contexto anônimo iniciou com cookies");
    return context;
  } catch (error) {
    if (attempt < 1 && browserWasClosed(error)) {
      if (activeBrowser === current) activeBrowser = null;
      await current.close().catch(() => undefined);
      return anonymousContext(attempt + 1);
    }
    throw error;
  }
}

function browserWasClosed(error: unknown): boolean {
  return error instanceof Error && error.message.toLowerCase().includes("has been closed");
}

async function openListing(url: string, attempt = 0): Promise<string> {
  const context = await anonymousContext();
  try {
    const page = await context.newPage();
    const client = await context.newCDPSession(page);
    await client.send("Network.setCacheDisabled", { cacheDisabled: true });
    await delay(700 + Math.floor(Math.random() * 800));
    const response = await page.goto(url, { waitUntil: "domcontentloaded" });
    const status = response?.status() ?? 0;
    if (status === 403 || status === 429) throw new OlxRefusedError();

    await page.waitForSelector("section.olx-adcard .olx-adcard__location", { timeout: 12_000 }).catch(() => undefined);

    const html = await page.content();
    const title = await page.title();
    if (isChallenge(title, html)) throw new OlxRefusedError();
    return html;
  } catch (error) {
    await context.close().catch(() => undefined);
    if (attempt < 1 && browserWasClosed(error)) {
      const stale = activeBrowser;
      activeBrowser = null;
      await stale?.close().catch(() => undefined);
      return openListing(url, attempt + 1);
    }
    throw error;
  } finally {
    await context.close().catch(() => undefined);
  }
}

function isChallenge(title: string, html: string): boolean {
  const head = `${title}\n${html.slice(0, 2500)}`.toLowerCase();
  return head.includes("attention required") || head.includes("cf-browser-verification") || head.includes("just a moment");
}
