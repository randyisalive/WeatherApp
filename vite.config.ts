/// <reference types="vitest" />
import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import { dispatchNodeApiRequest } from "./server/apiRouter";

function apiRoutesPlugin(): Plugin {
  const mount = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    dispatchNodeApiRequest(req, res)
      .then((handled) => {
        if (!handled) next();
      })
      .catch(() => {
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Internal server error" }));
        } else {
          res.end();
        }
      });
  };

  return {
    name: "cirrus-api-routes",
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
  if (mode !== "test") {
    for (const [key, value] of Object.entries(env)) {
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }

  const nineRouterOrigin = (env.NINEROUTER_BASE_URL || "http://localhost:20128").replace(
    /\/v1\/?$/,
    ""
  );

  return {
    plugins: [react(), apiRoutesPlugin()],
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
