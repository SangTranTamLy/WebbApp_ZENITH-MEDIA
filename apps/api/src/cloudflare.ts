import express from "express";
import { injectShareMeta } from "@zenith/shared/share";
import { shareMeta, sitemap } from "./services/sharing.js";
import { createServer } from "node:http";
import { AsyncLocalStorage } from "node:async_hooks";
import { handleAsNodeRequest } from "cloudflare:node";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { connectPostgres } from "./db/connect.js";
import type { Repository } from "./db/repository.js";
import { R2Storage } from "./integrations/storage.js";
import { dispatchBatch } from "./integrations/delivery.js";

// Real Express adapter. Connections belong to one request, never another isolate request.
const scope = new AsyncLocalStorage<Repository>();
const scoped = new Proxy({} as Repository, {
  get(_target, key) {
    const repo = scope.getStore();
    if (!repo) throw new Error("Database accessed outside request scope");
    const value = repo[key as keyof Repository];
    return typeof value === "function" ? value.bind(repo) : value;
  },
});
let application: ReturnType<typeof createApp> | null = null;
const shell = express();
shell.get("/api/runtime", (_req, res) =>
  res.json({
    ok: true,
    framework: "express",
    runtime: "cloudflare-workers",
    productionValidated: false,
  }),
);
shell.use((req, res, next) => {
  if (!application) {
    res.status(503).json({
      error: {
        code: "SETUP_REQUIRED",
        message: "Store services are not configured.",
      },
    });
    return;
  }
  application(req, res, next);
});
createServer(shell).listen(8080);
type Bindings = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  [name: string]: unknown;
};
function workerConfig(env: Bindings) {
  const variables = Object.fromEntries(
    Object.entries(env).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  return loadConfig({ ...variables, NODE_ENV: "production" });
}
type Execution = { waitUntil(promise: Promise<unknown>): void };
export default {
  async fetch(request: Request, env: Bindings, ctx: Execution) {
    if (new URL(request.url).pathname === "/api/runtime")
      return handleAsNodeRequest(8080, request);
    let config;
    try {
      config = workerConfig(env);
    } catch {
      return Response.json(
        {
          error: {
            code: "SETUP_REQUIRED",
            message: "Store services are not configured.",
          },
        },
        { status: 503 },
      );
    }
    const connection = connectPostgres(config.databaseUrl);
    application ??= createApp(scoped, config, new R2Storage(config));
    try {
      const url = new URL(request.url);
      if (url.pathname === "/sitemap.xml")
        return new Response(
          await sitemap(
            connection.repository,
            config.origin,
            Math.min(
              99999,
              Math.max(
                0,
                Math.trunc(Number(url.searchParams.get("page"))) || 0,
              ),
            ),
          ),
          { headers: { "Content-Type": "application/xml; charset=utf-8" } },
        );
      if (url.pathname === "/shop" || url.pathname.startsWith("/products/")) {
        const meta = await shareMeta(
          connection.repository,
          config.origin,
          url.pathname,
        );
        const template = await env.ASSETS.fetch(
          new Request(new URL("/index.html", request.url), { method: "GET" }),
        );
        if (!template.ok) return template;
        return new Response(injectShareMeta(await template.text(), meta), {
          status: meta.status,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-cache",
          },
        });
      }
      return await scope.run(connection.repository, () =>
        handleAsNodeRequest(8080, request),
      );
    } finally {
      ctx.waitUntil(connection.close());
    }
  },
  async scheduled(_event: unknown, env: Bindings, ctx: Execution) {
    const config = workerConfig(env);
    const connection = connectPostgres(config.databaseUrl);
    ctx.waitUntil(
      dispatchBatch(connection.repository, config).finally(() =>
        connection.close(),
      ),
    );
  },
};
