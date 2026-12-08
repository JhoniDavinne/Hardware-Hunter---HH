import cors from "cors";
import express, { type NextFunction, type Request, type RequestHandler, type Response } from "express";
import { spawn } from "node:child_process";
import { timingSafeEqual } from "node:crypto";
import { ZodError } from "zod";
import { OLX_BENEFITS } from "../olx/config/params.ts";
import { OLX_CATEGORIES } from "../olx/config/categories.ts";
import { OLX_LOCATIONS } from "../olx/config/locations.ts";
import { buildSearchUrls } from "../olx/url-builder/buildSearchUrls.ts";
import { clearHistory, dashboardStats, getAdvertisement, listAdvertisements, removeFavorite, setFavorite } from "../repositories/advertisements.ts";
import {
  createSavedSearch,
  deleteSavedSearch,
  getSavedSearch,
  listSavedSearches,
  updateSavedSearch,
} from "../repositories/savedSearches.ts";
import { cancelRun, getRun, latestRunId } from "../repositories/searchRuns.ts";
import { createTagRule, deleteTagRule, listTagRules } from "../repositories/tagRules.ts";
import { searchService } from "../services/searchService.ts";
import { savedSearchSchema, searchRequestSchema } from "./schema.ts";

export function createApp(): express.Express {
  const app = express();
  const trustedOrigins = new Set([
    "https://hardware-hunter-dbless.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]);
  app.use((req, res, next) => {
    if (trustedOrigins.has(req.header("origin") ?? "") && req.header("access-control-request-private-network") === "true") {
      res.setHeader("Access-Control-Allow-Private-Network", "true");
    }
    next();
  });
  app.use(cors({
    origin: (origin, callback) => callback(null, !origin || trustedOrigins.has(origin)),
    allowedHeaders: ["content-type", "x-hh-access"],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/access", (req, res) => {
    const denied = accessDenied(req.header("x-hh-access"));
    if (denied) {
      res.status(denied.status).json({ error: denied.error });
      return;
    }
    res.json({ ok: true });
  });

  app.use("/api", (req, res, next) => {
    const denied = accessDenied(req.header("x-hh-access"));
    if (!denied) {
      next();
      return;
    }
    res.status(denied.status).json({ error: denied.error });
  });

  app.post("/api/exit", (_req, res) => {
    res.json({ ok: true });
    setTimeout(stopLauncher, 400);
  });

  app.get("/api/tags", asyncRoute(async (_req, res) => res.json(await listTagRules())));

  app.post("/api/tags", asyncRoute(async (req, res) => {
    const tag = typeof req.body?.tag === "string" ? req.body.tag : "";
    const created = await createTagRule(tag);
    if (!created.ok) {
      res.status(created.status).json({ error: created.error });
      return;
    }
    res.status(201).json(created.rule);
  }));

  app.delete("/api/tags/:tag", asyncRoute(async (req, res) => {
    const raw = Array.isArray(req.params.tag) ? req.params.tag[0] : req.params.tag;
    const tag = decodeURIComponent(raw ?? "");
    if (!await deleteTagRule(tag)) {
      res.status(404).json({ error: "Tag não encontrada." });
      return;
    }
    res.status(204).end();
  }));

  app.get("/api/categories", (_req, res) => {
    res.json(OLX_CATEGORIES.map(({ id, slug, label }) => ({ id, slug, label })));
  });

  app.get("/api/locations", (_req, res) => {
    res.json(OLX_LOCATIONS);
  });

  app.get("/api/benefits", (_req, res) => {
    res.json(OLX_BENEFITS);
  });

  app.get("/api/dashboard", asyncRoute(async (_req, res) => res.json(await dashboardStats())));

  app.post("/api/url-preview", (req, res) => {
    const parsed = searchRequestSchema.safeParse(req.body);
    if (!parsed.success) return invalid(res, parsed.error);
    try {
      res.json(buildSearchUrls(parsed.data, 1));
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : "Pedido inválido." });
    }
  });

  app.post("/api/search", asyncRoute(async (req, res) => {
    const parsed = searchRequestSchema.safeParse(req.body);
    if (!parsed.success) return invalid(res, parsed.error);
    try {
      res.status(202).json(await searchService.start(parsed.data));
    } catch (error) {
      res.status(error instanceof Error && error.message.includes("servidor web") ? 503 : 400).json({ error: error instanceof Error ? error.message : "Pedido inválido." });
    }
  }));

  app.get("/api/search/latest", asyncRoute(async (_req, res) => {
    const id = await latestRunId();
    if (id == null) {
      res.status(204).end();
      return;
    }
    res.json({ id });
  }));

  app.get("/api/search/:id", asyncRoute(async (req, res) => {
    const id = numberParam(req.params.id);
    const found = id == null ? undefined : await getRun(id);
    if (!found) {
      res.status(404).json({ error: "Busca não encontrada." });
      return;
    }
    const highScore = found.advertisements.filter((ad) => ad.score >= 80).length;
    const newCount = found.advertisements.filter((ad) => ad.seenStatus === "new" || ad.seenStatus === "again").length;
    res.json({
      ...found,
      summary: {
        found: found.advertisements.length,
        newCount,
        known: found.advertisements.length - newCount,
        highScore,
      },
    });
  }));

  app.post("/api/search/:id/cancel", asyncRoute(async (req, res) => {
    const id = numberParam(req.params.id);
    if (id == null || !await cancelRun(id)) {
      res.status(404).json({ error: "Busca não encontrada ou já encerrada." });
      return;
    }
    res.json({ ok: true });
  }));

  app.delete("/api/history", asyncRoute(async (_req, res) => {
    try {
      res.json(await clearHistory());
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao limpar o histórico.";
      res.status(500).json({ error: message });
    }
  }));

  app.get("/api/advertisements", asyncRoute(async (req, res) => {
    const favorite = req.query.favorite === "true";
    const limit = Math.min(500, Math.max(1, Number(req.query.limit ?? 100) || 100));
    res.json(await listAdvertisements({ favorite, limit }));
  }));

  app.get("/api/advertisements/:id", asyncRoute(async (req, res) => {
    const id = numberParam(req.params.id);
    const ad = id == null ? undefined : await getAdvertisement(id);
    if (!ad) {
      res.status(404).json({ error: "Anúncio não encontrado." });
      return;
    }
    res.json(ad);
  }));

  app.post("/api/advertisements/:id/favorite", asyncRoute(async (req, res) => {
    const id = numberParam(req.params.id);
    if (id == null || !await getAdvertisement(id)) {
      res.status(404).json({ error: "Anúncio não encontrado." });
      return;
    }
    const notes = typeof req.body?.notes === "string" ? req.body.notes.slice(0, 500) : undefined;
    await setFavorite(id, notes);
    res.json(await getAdvertisement(id));
  }));

  app.delete("/api/advertisements/:id/favorite", asyncRoute(async (req, res) => {
    const id = numberParam(req.params.id);
    if (id == null) {
      res.status(404).json({ error: "Anúncio não encontrado." });
      return;
    }
    await removeFavorite(id);
    res.status(204).end();
  }));

  app.get("/api/saved-searches", asyncRoute(async (_req, res) => res.json(await listSavedSearches())));

  app.post("/api/saved-searches", asyncRoute(async (req, res) => {
    const parsed = savedSearchSchema.safeParse(req.body);
    if (!parsed.success) return invalid(res, parsed.error);
    res.status(201).json(await createSavedSearch(parsed.data.name, parsed.data.request));
  }));

  app.put("/api/saved-searches/:id", asyncRoute(async (req, res) => {
    const id = numberParam(req.params.id);
    const parsed = savedSearchSchema.safeParse(req.body);
    if (id == null) {
      res.status(404).json({ error: "Pesquisa não encontrada." });
      return;
    }
    if (!parsed.success) return invalid(res, parsed.error);
    const updated = await updateSavedSearch(id, parsed.data.name, parsed.data.request);
    if (!updated) {
      res.status(404).json({ error: "Pesquisa não encontrada." });
      return;
    }
    res.json(updated);
  }));

  app.delete("/api/saved-searches/:id", asyncRoute(async (req, res) => {
    const id = numberParam(req.params.id);
    if (id == null || !await deleteSavedSearch(id)) {
      res.status(404).json({ error: "Pesquisa não encontrada." });
      return;
    }
    res.status(204).end();
  }));

  app.post("/api/saved-searches/:id/run", asyncRoute(async (req, res) => {
    const id = numberParam(req.params.id);
    const saved = id == null ? undefined : await getSavedSearch(id);
    if (!saved) {
      res.status(404).json({ error: "Pesquisa não encontrada." });
      return;
    }
    try {
      res.status(202).json(await searchService.start(saved.request, saved.id));
    } catch (error) {
      res.status(error instanceof Error && error.message.includes("servidor web") ? 503 : 500).json({ error: error instanceof Error ? error.message : "Falha ao iniciar a busca." });
    }
  }));

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = error instanceof Error ? error.message : "Erro interno.";
    res.status(500).json({ error: message });
  });

  return app;
}

function asyncRoute(handler: RequestHandler): RequestHandler {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function numberParam(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function invalid(res: Response, error: ZodError): void {
  const details = [...new Set(error.issues.map(describeIssue))];
  res.status(400).json({ error: details.join(" "), details });
}

function accessDenied(given: string | undefined): { status: number; error: string } | null {
  const expected = process.env.ACCESS_CODE;
  if (!expected) {
    return process.env.NODE_ENV === "production"
      ? { status: 503, error: "Senha de acesso não configurada no servidor (ACCESS_CODE)." }
      : null;
  }
  if (!given) return { status: 401, error: "Senha incorreta." };
  const expectedBuffer = Buffer.from(expected);
  const givenBuffer = Buffer.from(given);
  if (expectedBuffer.length !== givenBuffer.length || !timingSafeEqual(expectedBuffer, givenBuffer)) {
    return { status: 401, error: "Senha incorreta." };
  }
  return null;
}

const FIELD_LABELS: Record<string, string> = {
  query: "Termo de busca",
  categories: "Categorias",
  location: "Local",
  "olxFilters.benefit": "Benefício",
  "olxFilters.benefits": "Benefícios",
  "olxFilters.advertiser": "Tipo de anunciante",
  "olxFilters.sort": "Ordenação da OLX",
  "olxFilters.minPrice": "Preço mínimo",
  "olxFilters.maxPrice": "Preço máximo",
  resultLimit: "Limite de resultados",
  "filters.keywords": "Palavras desejadas",
  "filters.requiredKeywords": "Palavras obrigatórias",
  "filters.requiredMode": "Modo das palavras obrigatórias",
  "filters.excludedKeywords": "Palavras para excluir",
  "filters.exclusionMode": "Modo de exclusão",
  "filters.minimumScore": "Score mínimo",
  name: "Nome da pesquisa",
  request: "Pesquisa salva",
};

function stopLauncher(): void {
  const launcher = Number(process.env.HH_LAUNCHER_PID);
  if (Number.isInteger(launcher) && launcher > 0) {
    const killer = spawn("taskkill", ["/PID", String(launcher), "/T", "/F"], {
      windowsHide: true,
      detached: true,
      stdio: "ignore",
    });
    killer.unref();
    return;
  }
  process.exit(0);
}

function describeIssue(issue: ZodError["issues"][number]): string {
  const label = fieldLabel(issue.path);
  if (issue.code === "too_big") {
    if (issue.type === "array") return `${label} aceita no máximo ${issue.maximum} itens.`;
    if (issue.type === "string") return `${label} pode ter no máximo ${issue.maximum} caracteres.`;
    return `${label} não pode ser maior que ${issue.maximum}.`;
  }
  if (issue.code === "too_small") {
    if (issue.type === "string" && issue.minimum === 1) return `${label} não pode ficar vazio.`;
    if (issue.type === "array") return `${label} precisa de pelo menos ${issue.minimum} itens.`;
    if (issue.type === "string") return `${label} precisa ter pelo menos ${issue.minimum} caracteres.`;
    return `${label} não pode ser menor que ${issue.minimum}.`;
  }
  if (issue.code === "invalid_type") {
    return issue.received === "undefined" ? `${label} é obrigatório.` : `${label} está em um formato inválido.`;
  }
  if (issue.code === "invalid_enum_value") return `${label} tem um valor que o Hardware Hunter não reconhece.`;
  if (issue.code === "invalid_string") return `${label} está em um formato inválido.`;
  return `${label} não passou na validação.`;
}

function fieldLabel(path: Array<string | number>): string {
  const parts = path.filter((part) => typeof part !== "number").map(String);
  while (parts.length > 0) {
    const label = FIELD_LABELS[parts.join(".")];
    if (label) return label;
    parts.pop();
  }
  return "Campo";
}
