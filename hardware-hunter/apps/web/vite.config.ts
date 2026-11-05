import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vite";
import { handleOlxHttp } from "../server/src/olx/client/handleOlxRequest";

function olxDevApi(): Plugin {
  return {
    name: "hh-olx-dev-api",
    configureServer(server) {
      server.middlewares.use("/api/olx", (req, res, next) => {
        void respondOlx(req, res).catch(next);
      });
    },
  };
}

async function respondOlx(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const result = await handleOlxHttp({
    method: req.method ?? "GET",
    header: (name) => headerValue(req.headers[name.toLowerCase()]),
    json: await readJson(req),
  });
  res.statusCode = result.status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(result.body));
}

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw) as unknown;
}

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react(), tailwindcss(), olxDevApi()],
  resolve: {
    alias: {
      "@shared": fileURLToPath(new URL("../../shared", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": "http://127.0.0.1:3000",
    },
    fs: {
      allow: [fileURLToPath(new URL("../..", import.meta.url))],
    },
  },
  build: {
    outDir: fileURLToPath(new URL("../../dist/web", import.meta.url)),
    emptyOutDir: true,
  },
});
