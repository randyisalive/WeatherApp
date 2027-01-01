import type { IncomingMessage, ServerResponse } from "node:http";
import healthHandler from "../api/health";
import forecastHandler from "../api/forecast";
import geocodeHandler from "../api/geocode";
import currentWeatherHandler from "../api/current-weather";
import weatherHandler from "../api/weather";
import aiSummaryHandler from "../api/ai-summary";
import aiModelsHandler from "../api/ai-models";

type ApiHandler = (request: Request) => Promise<Response>;

const API_ROUTES: Record<string, ApiHandler> = {
  "/api/health": healthHandler,
  "/api/forecast": forecastHandler,
  "/api/geocode": geocodeHandler,
  "/api/current-weather": currentWeatherHandler,
  "/api/weather": weatherHandler,
  "/api/ai-summary": aiSummaryHandler,
  "/api/ai-models": aiModelsHandler,
};

export const MAX_BODY_BYTES = 1_048_576; // 1 MB

function normalizePathname(rawPathname: string): string {
  if (rawPathname.length > 1 && rawPathname.endsWith("/")) {
    return rawPathname.replace(/\/+$/, "");
  }
  return rawPathname;
}

export async function handleApiRequest(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  const pathname = normalizePathname(url.pathname);

  if (pathname !== "/api" && !pathname.startsWith("/api/")) {
    return null;
  }

  const handler = API_ROUTES[pathname];
  if (!handler) {
    return new Response(JSON.stringify({ error: "API endpoint not found" }), {
      status: 404,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  }

  try {
    return await handler(request);
  } catch {
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  }
}

class PayloadTooLargeError extends Error {
  constructor() {
    super("Request body exceeds maximum allowed size");
    this.name = "PayloadTooLargeError";
  }
}

async function readNodeRequestBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  return new Promise<Buffer>((resolve, reject) => {
    let settled = false;

    const onData = (chunk: Buffer | string) => {
      if (settled) return;
      const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        req.removeListener("data", onData);
        req.removeListener("end", onEnd);
        req.removeListener("error", onError);
        req.resume();
        reject(new PayloadTooLargeError());
        return;
      }
      chunks.push(buf);
    };

    const onEnd = () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks));
    };

    const onError = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on("data", onData);
    req.on("end", onEnd);
    req.on("error", onError);
  });
}

export async function dispatchNodeApiRequest(
  req: IncomingMessage,
  res: ServerResponse
): Promise<boolean> {
  const rawUrl = req.url ?? "/";
  const queryIdx = rawUrl.indexOf("?");
  const rawPath = queryIdx >= 0 ? rawUrl.slice(0, queryIdx) : rawUrl;
  const pathname = normalizePathname(rawPath);

  if (pathname !== "/api" && !pathname.startsWith("/api/")) {
    return false;
  }

  const host = req.headers.host ?? "localhost:3000";
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") {
      headers.set(key, value);
    } else if (Array.isArray(value)) {
      headers.set(key, value.join(", "));
    }
  }

  if (!headers.has("x-forwarded-for") && req.socket?.remoteAddress) {
    headers.set("x-forwarded-for", req.socket.remoteAddress);
  }

  const method = (req.method ?? "GET").toUpperCase();
  let body: BodyInit | undefined;

  if (method !== "GET" && method !== "HEAD") {
    try {
      const buf = await readNodeRequestBody(req);
      if (buf.length > 0) {
        body = new Uint8Array(buf);
      }
    } catch (err) {
      if (err instanceof PayloadTooLargeError) {
        res.statusCode = 413;
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify({ error: err.message }));
        return true;
      }
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify({ error: "Failed to read request body" }));
      return true;
    }
  }

  const webRequest = new Request(`http://${host}${rawUrl}`, {
    method,
    headers,
    body,
  });

  const webResponse = await handleApiRequest(webRequest);
  if (!webResponse) {
    return false;
  }

  res.statusCode = webResponse.status;
  webResponse.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });

  if (method === "HEAD") {
    res.end();
    return true;
  }

  const responseBuffer = Buffer.from(await webResponse.arrayBuffer());
  res.end(responseBuffer);
  return true;
}
