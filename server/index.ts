import http from "node:http";
import { stat, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzip } from "node:zlib";
import { promisify } from "node:util";
import { dispatchNodeApiRequest } from "./apiRouter";

const gzipAsync = promisify(gzip);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || "3000");
const STATIC_DIR = path.resolve(process.env.STATIC_DIR || path.join(__dirname, "../dist"));
const INDEX_HTML_PATH = path.join(STATIC_DIR, "index.html");
const GZIP_MIN_BYTES = 1024;
const SHUTDOWN_TIMEOUT_MS = 10_000;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

const COMPRESSIBLE_TYPES = [
  "text/",
  "application/json",
  "application/javascript",
  "application/xml",
  "image/svg+xml",
];

function applySecurityHeaders(res: http.ServerResponse): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
}

function isCompressible(contentType: string): boolean {
  return COMPRESSIBLE_TYPES.some((prefix) => contentType.startsWith(prefix));
}

function getCacheControl(relPath: string): string {
  const normalized = relPath.replace(/\\/g, "/");
  if (normalized === "index.html" || normalized.endsWith(".html")) {
    return "no-cache";
  }
  if (normalized.startsWith("assets/")) {
    return "public, max-age=31536000, immutable";
  }
  return "public, max-age=86400";
}

function acceptsGzip(req: http.IncomingMessage): boolean {
  const header = req.headers["accept-encoding"];
  if (!header) return false;
  const value = Array.isArray(header) ? header.join(",") : header;
  return /\bgzip\b/i.test(value);
}

async function sendFile(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  filePath: string,
  relPath: string
): Promise<void> {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
  const cacheControl = getCacheControl(relPath);
  const data = await readFile(filePath);

  res.statusCode = 200;
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", cacheControl);

  const shouldGzip =
    data.length > GZIP_MIN_BYTES && isCompressible(contentType) && acceptsGzip(req);

  if (shouldGzip) {
    const compressed = await gzipAsync(data);
    res.setHeader("Content-Encoding", "gzip");
    res.setHeader("Vary", "Accept-Encoding");
    res.setHeader("Content-Length", String(compressed.length));
    res.end(req.method === "HEAD" ? undefined : compressed);
    return;
  }

  res.setHeader("Content-Length", String(data.length));
  res.end(req.method === "HEAD" ? undefined : data);
}

async function tryStatFile(filePath: string): Promise<boolean> {
  try {
    const info = await stat(filePath);
    return info.isFile();
  } catch {
    return false;
  }
}

async function serveStatic(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  rawPath: string
): Promise<void> {
  const method = (req.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Allow", "GET, HEAD");
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Malformed URI" }));
    return;
  }

  if (decodedPath.includes("\0")) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Invalid path" }));
    return;
  }

  const trimmed = decodedPath.replace(/^\/+/, "");
  const resolved = path.resolve(STATIC_DIR, trimmed || "index.html");

  if (resolved !== STATIC_DIR && !resolved.startsWith(STATIC_DIR + path.sep)) {
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Forbidden" }));
    return;
  }

  if (await tryStatFile(resolved)) {
    const relPath = path.relative(STATIC_DIR, resolved);
    await sendFile(req, res, resolved, relPath);
    return;
  }

  // Missing immutable asset bundles should return 404 rather than HTML.
  if (decodedPath.startsWith("/assets/")) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Not found");
    return;
  }

  // SPA history fallback (includes coordinate routes with dots such as /weather/coord--6.21-106.85).
  if (await tryStatFile(INDEX_HTML_PATH)) {
    await sendFile(req, res, INDEX_HTML_PATH, "index.html");
    return;
  }

  res.statusCode = 404;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ error: "Frontend build not found" }));
}

const server = http.createServer((req, res) => {
  applySecurityHeaders(res);

  const rawUrl = req.url ?? "/";
  const queryIdx = rawUrl.indexOf("?");
  const rawPath = queryIdx >= 0 ? rawUrl.slice(0, queryIdx) : rawUrl;

  dispatchNodeApiRequest(req, res)
    .then(async (handled) => {
      if (handled) return;
      await serveStatic(req, res, rawPath);
    })
    .catch((err: unknown) => {
      console.error("[cirrus-server] Request error:", err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "Internal server error" }));
      } else {
        res.end();
      }
    });
});

server.listen(PORT, HOST, () => {
  const weatherApiEnabled = Boolean(process.env.WEATHERAPI_KEY?.trim());
  const openWeatherEnabled = Boolean(process.env.OPENWEATHER_API_KEY?.trim());
  const nineRouterConfigured = Boolean(process.env.NINEROUTER_BASE_URL?.trim());
  console.log(
    `[cirrus-server] Listening on http://${HOST}:${PORT} (static: ${STATIC_DIR}) ` +
      `providers={openMeteo:true, weatherApi:${weatherApiEnabled}, openWeather:${openWeatherEnabled}, nineRouter:${nineRouterConfigured}}`
  );
});

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[cirrus-server] Received ${signal}, shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error("[cirrus-server] Forced exit after timeout");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceTimer.unref();

  server.close((err) => {
    clearTimeout(forceTimer);
    if (err) {
      console.error("[cirrus-server] Error closing server:", err);
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
