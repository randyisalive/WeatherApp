/// <reference types="vitest" />
import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import currentWeatherHandler from "./api/current-weather";

function currentWeatherApiPlugin(): Plugin {
  const mount = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url ?? "";
    if (!rawUrl.startsWith("/api/current-weather")) {
      next();
      return;
    }

    const host = req.headers.host ?? "localhost:5173";
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === "string") headers.set(key, value);
      else if (Array.isArray(value)) headers.set(key, value.join(", "));
    }

    const webRequest = new Request(`http://${host}${rawUrl}`, {
      method: req.method ?? "GET",
      headers,
    });

    currentWeatherHandler(webRequest)
      .then(async (webResponse) => {
        res.statusCode = webResponse.status;
        webResponse.headers.forEach((value, key) => {
          res.setHeader(key, value);
        });
        const body = await webResponse.text();
        res.end(body);
      })
      .catch(() => {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "Internal server error" }));
      });
  };

  return {
    name: "cirrus-current-weather-api",
    configureServer(server) {
      server.middlewares.use(mount);
    },
    configurePreviewServer(server) {
      server.middlewares.use(mount);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const nineRouterOrigin = (env.NINEROUTER_BASE_URL || "http://localhost:20128").replace(
    /\/v1\/?$/,
    ""
  );

  return {
    plugins: [react(), currentWeatherApiPlugin()],
    server: {
      proxy: {
        "/9router": {
          target: nineRouterOrigin,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/9router/, ""),
        },
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: "./src/test/setup.ts",
      css: true,
    },
  };
});
