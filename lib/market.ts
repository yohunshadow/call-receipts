import type { Candle, Holder, TokenInfo, Trade } from "./types";
import { getCandles, getHolders, getToken, getTrades, listTokens, searchTokens } from "./terminal";

const cache = new Map<string, { expires: number; value: unknown }>();

function cached<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value as T);
  return fn().then((value) => {
    cache.set(key, { expires: Date.now() + ttl, value });
    return value;
  });
}

async function gecko(path: string) {
  const res = await fetch(`https://api.geckoterminal.com/api/v2${path}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GeckoTerminal ${res.status}`);
  return res.json();
}

async function topPool(mint: string) {
  return cached(`pool:${mint}`, 10 * 60_000, async () => {
    const data = await gecko(
      `/search/pools?query=${encodeURIComponent(mint)}&network=solana`,
    );
    const pool = (data.data ?? []).find((row: { attributes?: { address?: string } }) => row.attributes?.address);
    if (!pool) throw new Error("No public pool found");
    return pool.attributes.address as string;
  });
}

function geckoTf(tf: string) {
  if (tf === "1m") return { path: "minute", aggregate: 1 };
  if (tf === "5m") return { path: "minute", aggregate: 5 };
  if (tf === "15m") return { path: "minute", aggregate: 15 };
  if (tf === "1h") return { path: "hour", aggregate: 1 };
  if (tf === "4h") return { path: "hour", aggregate: 4 };
  return { path: "day", aggregate: 1 };
}

async function geckoCandles(mint: string, tf: string): Promise<Candle[]> {
  const pool = await topPool(mint);
  const spec = geckoTf(tf);
  const data = await gecko(
    `/networks/solana/pools/${pool}/ohlcv/${spec.path}?aggregate=${spec.aggregate}&limit=120`,
  );
  const rows = (data.data?.attributes?.ohlcv_list ?? []) as number[][];
  return rows
    .map((row) => ({ t: row[0], o: row[1], h: row[2], l: row[3], c: row[4], v: row[5] }))
    .sort((a, b) => a.t - b.t);
}

async function geckoTrades(mint: string): Promise<Trade[]> {
  const pool = await topPool(mint);
  const data = await gecko(`/networks/solana/pools/${pool}/trades`);
  return ((data.data ?? []) as { id: string; attributes: Record<string, string> }[])
    .slice(0, 20)
    .map((row) => ({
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

async function rpcHolders(mint: string): Promise<Holder[]> {
  const rpc = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
  const largest = await fetch(rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTokenLargestAccounts",
      params: [mint],
    }),
  }).then((r) => r.json());
  const supplyRes = await fetch(rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "getTokenSupply",
      params: [mint],
    }),
  }).then((r) => r.json());
  const supply = Number(supplyRes.result?.value?.uiAmount || 0);
  const accounts = (largest.result?.value ?? []) as { address: string; uiAmount: number }[];
  return accounts.slice(0, 12).map((row) => ({
    wallet: row.address,
    amount: Number(row.uiAmount || 0),
    pct: supply > 0 ? (Number(row.uiAmount || 0) / supply) * 100 : 0,
  }));
}

export async function marketTokens() {
  try {
    const tokens = await listTokens();
    if (tokens.length) return { tokens, source: "Vibed Terminal" };
  } catch {
    // Fall through.
  }
  return { tokens: [] as TokenInfo[], source: "unavailable" };
}

export async function marketSearch(q: string) {
  try {
    const tokens = await searchTokens(q);
    if (tokens.length) return { tokens, source: "Vibed Terminal" };
  } catch {
    // Fall through.
  }
  return { tokens: [] as TokenInfo[], source: "unavailable" };
}

export async function marketToken(mint: string) {
  try {
    const token = await getToken(mint);
    if (token?.price != null) return { token, source: "Vibed Terminal" };
    if (token?.mint) {
      const candles = await geckoCandles(mint, "15m").catch(() => []);
      const last = candles.at(-1);
      if (last) return { token: { ...token, price: last.c }, source: "GeckoTerminal" };
      return { token, source: "Vibed Terminal" };
    }
  } catch {
    // Fall through.
  }
  try {
    const listed = await listTokens().catch(() => [] as TokenInfo[]);
    const known = listed.find((t) => t.mint === mint);
    const candles = await geckoCandles(mint, "15m");
    const last = candles.at(-1);
    return {
      token: {
        mint,
        symbol: known?.symbol || "TOKEN",
        name: known?.name || "Token",
        logo: known?.logo,
        price: last?.c ?? known?.price ?? 0,
        change24h: known?.change24h,
        mcap: known?.mcap,
        liquidity: known?.liquidity,
        spark: known?.spark,
      } as TokenInfo,
      source: "GeckoTerminal",
    };
  } catch {
    return { token: null, source: "unavailable" };
  }
}

export async function marketCandles(mint: string, tf: string) {
  try {
    const candles = await getCandles(mint, tf);
    if (candles.length) return { candles, source: "Vibed Terminal" };
  } catch {
    // Fall through.
  }
  try {
    const candles = await geckoCandles(mint, tf);
    if (candles.length) return { candles, source: "GeckoTerminal" };
  } catch {
    // Fall through.
  }
  return { candles: [] as Candle[], source: "unavailable" };
}

export async function marketTrades(mint: string) {
  try {
    const trades = await getTrades(mint);
    if (trades.length) return { trades, source: "Vibed Terminal" };
  } catch {
    // Fall through.
  }
  try {
    const trades = await geckoTrades(mint);
    if (trades.length) return { trades, source: "GeckoTerminal" };
  } catch {
    // Fall through.
  }
  return { trades: [] as Trade[], source: "unavailable" };
}

export async function marketHolders(mint: string) {
  try {
    const holders = await getHolders(mint);
    if (holders.some((h) => h.pct != null)) return { holders, source: "Vibed Terminal" };
    if (holders.length) {
      const supply = holders.reduce((sum, h) => sum + (h.amount || 0), 0);
      return {
        holders: holders.map((h) => ({
          ...h,
          pct: h.pct ?? (supply ? (h.amount / supply) * 100 : 0),
        })),
        source: "Vibed Terminal",
      };
    }
  } catch {
    // Fall through.
  }
  try {
    const holders = await rpcHolders(mint);
    if (holders.length) return { holders, source: "Solana RPC" };
  } catch {
    // Fall through.
  }
  return { holders: [] as Holder[], source: "unavailable" };
}
