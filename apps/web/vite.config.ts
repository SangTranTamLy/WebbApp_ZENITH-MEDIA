import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFile } from "node:fs/promises";
import { injectShareMeta, type ShareMeta } from "@zenith/shared/share";
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    {
      name: "local-product-sharing",
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const path = (req.url ?? "").split("?")[0];
          if (
            (req.method !== "GET" && req.method !== "HEAD") ||
            (path !== "/shop" && !path.startsWith("/products/"))
          )
            return next();
          try {
            const result = await fetch(
              (process.env.SHOP_DEV_API_URL || "http://127.0.0.1:4000") +
                "/api/sharing?path=" +
                encodeURIComponent(path),
            );
            if (result.status !== 404 && !result.ok) return next();
            const meta = (await result.json()) as ShareMeta;
            const template = await readFile(
              new URL("./index.html", import.meta.url),
              "utf8",
            );
            const html = await server.transformIndexHtml(
              path,
              injectShareMeta(template, meta),
            );
            res.statusCode = meta.status;
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.end(html);
          } catch {
            next();
          }
        });
      },
    },
    {
      name: "preload-store-font",
      apply: "build",
      transformIndexHtml: {
        order: "pre",
        handler: () => [
          {
            tag: "link",
            attrs: {
              rel: "preload",
              as: "font",
              type: "font/woff2",
              crossorigin: "anonymous",
              href: "/node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
            },
          },
        ],
      },
    },
  ],
  define: {
    "import.meta.env.VITE_DEMO": JSON.stringify(
      mode === "demo" ? "true" : "false",
    ),
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/sitemap.xml": {
        target: process.env.SHOP_DEV_API_URL || "http://127.0.0.1:4000",
        rewrite: (path) => "/api" + path,
      },
      "/api": {
        target: process.env.SHOP_DEV_API_URL || "http://127.0.0.1:4000",
        changeOrigin: true,
      },
      "/demo-previews": {
        target: process.env.SHOP_DEV_API_URL || "http://127.0.0.1:4000",
        changeOrigin: true,
      },
      "/demo-media": {
        target: process.env.SHOP_DEV_API_URL || "http://127.0.0.1:4000",
        changeOrigin: true,
      },
    },
  },
  build: { sourcemap: false },
}));
