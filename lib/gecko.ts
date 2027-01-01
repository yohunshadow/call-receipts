import type { Candle, TokenInfo, Trade } from "./types";

const BASE = "https://api.geckoterminal.com/api/v2";
const TIMEOUT_MS = 4000;

type CacheEntry = { expires: number; value: unknown };

const cache = new Map<string, CacheEntry>();
const lastGood = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

function geckoDown() {
  return process.env.GECKO_FORCE_DOWN === "1";
}

function num(value: unknown) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : undefined;
}

async function geckoGet<T>(path: string, ttl: number): Promise<T> {
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const pending = inflight.get(path);
  if (pending) return pending as Promise<T>;

  const request = (async () => {
    if (geckoDown()) throw new Error("GeckoTerminal is unavailable");
    const res = await fetch(`${BASE}${path}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`GeckoTerminal ${res.status}`);
    const body = (await res.json()) as T;
    cache.set(path, { expires: Date.now() + ttl, value: body });
    lastGood.set(path, body);
    return body;
  })()
    .catch((err) => {
      if (lastGood.has(path)) return lastGood.get(path) as T;
      throw err;
    })
    .finally(() => {
      inflight.delete(path);
    });

  inflight.set(path, request);
  return request;
}

type PoolRow = {
  attributes?: {
    address?: string;
    name?: string;
    base_token_price_usd?: string;
    reserve_in_usd?: string;
    market_cap_usd?: string | null;
    fdv_usd?: string | null;
    volume_usd?: { h24?: string };
    price_change_percentage?: { h24?: string };
  };
  relationships?: { base_token?: { data?: { id?: string } } };
};

type TokenRow = {
  id?: string;
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    decimals?: number;
    image_url?: string | null;
    price_usd?: string;
    market_cap_usd?: string | null;
    fdv_usd?: string | null;
    total_reserve_in_usd?: string;
    volume_usd?: { h24?: string };
  };
};

function mintFromId(id?: string) {
  if (!id) return "";
  return id.startsWith("solana_") ? id.slice("solana_".length) : id;
}

function tokenFromPool(pool: PoolRow, included: Map<string, TokenRow>): TokenInfo | null {
  const mint = mintFromId(pool.relationships?.base_token?.data?.id);
  if (!mint) return null;
  const meta = included.get(pool.relationships?.base_token?.data?.id || "");
  const attrs = pool.attributes ?? {};
  const price = num(attrs.base_token_price_usd);
  if (price == null) return null;
  const symbol = meta?.attributes?.symbol || attrs.name?.split("/")[0]?.trim() || "TOKEN";
  return {
    mint,
    symbol,
    name: meta?.attributes?.name || symbol,
    logo: meta?.attributes?.image_url,
    decimals: meta?.attributes?.decimals,
    price,
    change24h: num(attrs.price_change_percentage?.h24),
    mcap: num(attrs.market_cap_usd) ?? num(attrs.fdv_usd),
    liquidity: num(attrs.reserve_in_usd),
    volume24h: num(attrs.volume_usd?.h24),
  };
}

function includedMap(rows: TokenRow[] | undefined) {
  const map = new Map<string, TokenRow>();
  for (const row of rows ?? []) {
    if (row.id) map.set(row.id, row);
  }
  return map;
}

function dedupe(tokens: TokenInfo[]) {
  const seen = new Set<string>();
  const out: TokenInfo[] = [];
  for (const token of tokens) {
    if (seen.has(token.mint)) continue;
    seen.add(token.mint);
    out.push(token);
  }
  return out;
}

export async function geckoTokens(): Promise<TokenInfo[]> {
  const data = await geckoGet<{ data?: PoolRow[]; included?: TokenRow[] }>(
    "/networks/solana/trending_pools?page=1&include=base_token",
    60_000,
  );
  const included = includedMap(data.included);
  return dedupe((data.data ?? []).map((pool) => tokenFromPool(pool, included)).filter((t): t is TokenInfo => Boolean(t)));
}

export async function geckoSearch(query: string): Promise<TokenInfo[]> {
  const data = await geckoGet<{ data?: PoolRow[]; included?: TokenRow[] }>(
    `/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token`,
    45_000,
  );
  const included = includedMap(data.included);
  const tokens = dedupe(
    (data.data ?? []).map((pool) => tokenFromPool(pool, included)).filter((t): t is TokenInfo => Boolean(t)),
  );
  const q = query.trim().toLowerCase();
  return tokens.filter(
    (token) =>
      token.mint.toLowerCase() === q ||
      token.symbol.toLowerCase().includes(q) ||
      token.name.toLowerCase().includes(q),
  );
}

export async function geckoToken(mint: string): Promise<TokenInfo | null> {
  const data = await geckoGet<{ data?: TokenRow }>(`/networks/solana/tokens/${mint}`, 45_000);
  const attrs = data.data?.attributes;
  const price = num(attrs?.price_usd);
  if (!attrs?.address || price == null) return null;
  let change24h: number | undefined;
  let liquidity = num(attrs.total_reserve_in_usd);
  try {
    const pools = await geckoGet<{ data?: PoolRow[] }>(
      `/networks/solana/tokens/${mint}/pools?page=1`,
      60_000,
    );
    const top = pools.data?.[0]?.attributes;
    change24h = num(top?.price_change_percentage?.h24);
    liquidity = num(top?.reserve_in_usd) ?? liquidity;
  } catch {
    // Price and token info are enough if the pool list is unavailable.
  }
  return {
    mint: attrs.address,
    symbol: attrs.symbol || "TOKEN",
    name: attrs.name || attrs.symbol || "Token",
    logo: attrs.image_url,
    decimals: attrs.decimals,
    price,
    change24h,
    mcap: num(attrs.market_cap_usd) ?? num(attrs.fdv_usd),
    liquidity,
    volume24h: num(attrs.volume_usd?.h24),
  };
}

export async function geckoPrices(mints: string[]): Promise<Map<string, number>> {
  const unique = [...new Set(mints.filter(Boolean))];
  const map = new Map<string, number>();
  if (!unique.length) return map;
  const data = await geckoGet<{ data?: { attributes?: { token_prices?: Record<string, string> } } }>(
    `/simple/networks/solana/token_price/${unique.join(",")}`,
    30_000,
  );
  const prices = data.data?.attributes?.token_prices ?? {};
  for (const mint of unique) {
    const price = num(prices[mint]);
    if (price != null) map.set(mint, price);
  }
  return map;
}

export async function geckoTopPool(mint: string): Promise<string> {
  const data = await geckoGet<{ data?: PoolRow[] }>(`/networks/solana/tokens/${mint}/pools?page=1`, 10 * 60_000);
  const address = data.data?.[0]?.attributes?.address;
  if (address) return address;
  const search = await geckoGet<{ data?: PoolRow[] }>(
    `/search/pools?query=${encodeURIComponent(mint)}&network=solana`,
    10 * 60_000,
  );
  const found = (search.data ?? []).find((row) => row.attributes?.address)?.attributes?.address;
  if (!found) throw new Error("No public pool found");
  return found;
}

function geckoTf(tf: string) {
  if (tf === "1m") return { path: "minute", aggregate: 1 };
  if (tf === "5m") return { path: "minute", aggregate: 5 };
  if (tf === "15m") return { path: "minute", aggregate: 15 };
  if (tf === "1h") return { path: "hour", aggregate: 1 };
  if (tf === "4h") return { path: "hour", aggregate: 4 };
  return { path: "day", aggregate: 1 };
}

export async function geckoCandles(mint: string, tf: string): Promise<Candle[]> {
  const pool = await geckoTopPool(mint);
  const spec = geckoTf(tf);
  const data = await geckoGet<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
    `/networks/solana/pools/${pool}/ohlcv/${spec.path}?aggregate=${spec.aggregate}&limit=120`,
    30_000,
  );
  const rows = data.data?.attributes?.ohlcv_list ?? [];
  return rows
    .map((row) => ({ t: row[0], o: row[1], h: row[2], l: row[3], c: row[4], v: row[5] }))
    .sort((a, b) => a.t - b.t);
}

export async function geckoTrades(mint: string): Promise<Trade[]> {
  const pool = await geckoTopPool(mint);
  const data = await geckoGet<{ data?: { id: string; attributes: Record<string, string> }[] }>(
    `/networks/solana/pools/${pool}/trades`,
    20_000,
  );
  return (data.data ?? []).slice(0, 20).map((row) => ({
    id: row.id,
    side: row.attributes.kind === "sell" ? "sell" : "buy",
    usd: Number(row.attributes.volume_in_usd || 0),
    amount: Number(row.attributes.to_token_amount || row.attributes.from_token_amount || 0),
    price: Number(row.attributes.price_to_in_usd || row.attributes.price_from_in_usd || 0),
    wallet: row.attributes.tx_from_address || "",
    tx: row.attributes.tx_hash || "",
    at: row.attributes.block_timestamp || new Date().toISOString(),
  }));
}
