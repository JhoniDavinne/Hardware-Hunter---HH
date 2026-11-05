import type { IncomingMessage, ServerResponse } from "node:http";
import { handleOlxHttp } from "../apps/server/src/olx/client/handleOlxRequest";

export const config = {
  maxDuration: 10,
};

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse): Promise<void> {
  const result = await handleOlxHttp({
    method: req.method ?? "GET",
    header: (name) => {
      const value = req.headers[name.toLowerCase()];
      return Array.isArray(value) ? value[0] : value;
    },
    json: await readJson(req),
  });
  res.statusCode = result.status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(result.body));
}

async function readJson(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body != null && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body) return JSON.parse(req.body) as unknown;
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw) as unknown;
}
