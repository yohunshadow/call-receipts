import type { Candle, Holder, TokenInfo, Trade } from "./types";

const BASE = "https://vibed.cards/api/v1/terminal";
const DEFAULT_KEY = "pk_term_fbf95294373d9878ad25395153f56376";
const TIMEOUT_MS = 3500;

function vibedDown() {
  return process.env.VIBED_FORCE_DOWN === "1";
}

type CacheEntry = { expires: number; status: number; body: unknown };

const cache = new Map<string, CacheEntry>();
const lastGood = new Map<string, unknown>();

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function incompleteBody(body: unknown) {
  if (!body || typeof body !== "object") return false;
  if ("price" in body && (body as { price?: unknown }).price == null) return true;
  const tokens = (body as { tokens?: { price?: unknown }[] }).tokens;
  if (Array.isArray(tokens) && tokens.length > 0 && tokens.every((t) => t.price == null)) {
    return true;
  }
  const candles = (body as { candles?: unknown[] }).candles;
  if (Array.isArray(candles) && candles.length === 0) return true;
  const holders = (body as { holders?: { pct?: unknown }[] }).holders;
  if (Array.isArray(holders) && holders.length > 0 && holders.every((h) => h.pct == null)) {
    return true;
  }
  return false;
}

export function terminalKey() {
  return (
    process.env.NEXT_PUBLIC_VIBED_TERMINAL_KEY ||
    process.env.VIBED_TERMINAL_KEY ||
    DEFAULT_KEY
  );
}

function ttlFor(path: string) {
  if (path.includes("/candles")) return 15_000;
  if (path.includes("/trades")) return 8_000;
  if (path.includes("/holders")) return 30_000;
  if (path.startsWith("/tokens") && !path.includes("/tokens/")) return 20_000;
  if (path.startsWith("/search")) return 20_000;
  return 12_000;
}

export async function terminalFetch<T>(
  path: string,
  init?: RequestInit & { ttl?: number },
): Promise<T> {
  const method = (init?.method || "GET").toUpperCase();
  const cacheKey = `${method}:${path}:${typeof init?.body === "string" ? init.body : ""}`;
  const now = Date.now();
  if (vibedDown()) {
    throw new Error("Vibed Terminal is unavailable");
  }
  if (method === "GET") {
    const hit = cache.get(cacheKey);
    if (hit && hit.expires > now) {
      if (hit.status >= 400) {
        const err = new Error(
          (hit.body as { error?: { message?: string } })?.error?.message ||
            "Terminal request failed",
        ) as Error & { status: number; body: unknown };
        err.status = hit.status;
        err.body = hit.body;
        throw err;
      }
      return hit.body as T;
    }
  }

  const headers = new Headers(init?.headers);
  headers.set("x-vibed-key", terminalKey());
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let lastError: (Error & { status?: number; body?: unknown }) | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${BASE}${path}`, {
        ...init,
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      lastError = new Error("Vibed Terminal is unavailable") as Error & { status?: number; body?: unknown };
      lastError.status = 504;
      if (method === "GET" && lastGood.has(cacheKey)) return lastGood.get(cacheKey) as T;
      if (attempt < 1) continue;
      throw lastError;
    }

    let body: unknown = null;
    const text = await res.text();
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { error: { message: text || "Unexpected terminal response" } };
    }

    const incomplete = method === "GET" && incompleteBody(body);
    if (res.ok && !incomplete) {
      if (method === "GET") {
        const ttl = init?.ttl ?? ttlFor(path);
        cache.set(cacheKey, { expires: Date.now() + ttl, status: res.status, body });
        lastGood.set(cacheKey, body);
      }
      return body as T;
    }

    if (res.ok && incomplete && lastGood.has(cacheKey)) {
      return lastGood.get(cacheKey) as T;
    }

    const message =
      (body as { error?: { message?: string } })?.error?.message ||
      (res.status === 429
        ? "The terminal is busy. Wait a minute and try again."
        : "Terminal request failed");
    lastError = new Error(message) as Error & { status: number; body: unknown };
    lastError.status = res.status || 502;
    lastError.body = body;

    if (attempt < 1 && (res.status === 429 || res.status >= 500 || incomplete)) {
      await sleep(res.status === 429 ? 400 : 200);
      continue;
    }

    if (method === "GET" && lastGood.has(cacheKey)) {
      return lastGood.get(cacheKey) as T;
    }
    if (res.ok && incomplete) return body as T;
    throw lastError;
  }

  if (method === "GET" && lastGood.has(cacheKey)) {
    return lastGood.get(cacheKey) as T;
  }
  throw lastError ?? new Error("Terminal request failed");
}

export async function listTokens() {
  const data = await terminalFetch<{ tokens: TokenInfo[] }>("/tokens");
  return data.tokens ?? [];
}

export async function getToken(mint: string) {
  return terminalFetch<TokenInfo>(`/tokens/${mint}`);
}

export async function searchTokens(q: string) {
  const data = await terminalFetch<{ tokens: TokenInfo[] }>(
    `/search?q=${encodeURIComponent(q)}`,
  );
  return data.tokens ?? [];
}

export async function getCandles(mint: string, tf: string) {
  const data = await terminalFetch<{ candles: Candle[] }>(
    `/tokens/${mint}/candles?tf=${encodeURIComponent(tf)}`,
  );
  return data.candles ?? [];
}

export async function getTrades(mint: string) {
  const data = await terminalFetch<{ trades: Trade[] }>(`/tokens/${mint}/trades`);
  return data.trades ?? [];
}

export async function getHolders(mint: string) {
  const data = await terminalFetch<{ holders: Holder[] }>(
    `/tokens/${mint}/holders`,
  );
  return data.holders ?? [];
}

export async function quoteTrade(body: Record<string, unknown>) {
  return terminalFetch<{ quote: Record<string, unknown> }>("/quote", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
