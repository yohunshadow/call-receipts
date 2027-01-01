import type { Candle, Holder, TokenInfo, Trade } from "./types";
import { geckoCandles, geckoPrices, geckoSearch, geckoToken, geckoTokens, geckoTrades } from "./gecko";
import { getCandles, getHolders, getToken, getTrades, listTokens, searchTokens } from "./terminal";

const lastGood = new Map<string, unknown>();

function remember<T>(key: string, value: T) {
  lastGood.set(key, value);
  return value;
}

function recalled<T>(key: string) {
  return (lastGood.get(key) as T | undefined) ?? null;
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
    signal: AbortSignal.timeout(4000),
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
    signal: AbortSignal.timeout(4000),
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
    if (tokens.length) return remember("tokens", { tokens, source: "Vibed Terminal" });
  } catch {
    // Fall through to the public pool list.
  }
  try {
    const tokens = await geckoTokens();
    if (tokens.length) return remember("tokens", { tokens, source: "GeckoTerminal" });
  } catch {
    // Fall through to the last cached list.
  }
  const cached = recalled<{ tokens: TokenInfo[]; source: string }>("tokens");
  if (cached?.tokens.length) return { ...cached, source: "Last cached prices" };
  return { tokens: [] as TokenInfo[], source: "unavailable" };
}

export async function marketSearch(q: string) {
  const key = `search:${q}`;
  try {
    const tokens = await searchTokens(q);
    if (tokens.length) return remember(key, { tokens, source: "Vibed Terminal" });
  } catch {
    // Fall through.
  }
  try {
    const tokens = await geckoSearch(q);
    if (tokens.length) return remember(key, { tokens, source: "GeckoTerminal" });
  } catch {
    // Fall through.
  }
  const cached = recalled<{ tokens: TokenInfo[]; source: string }>(key);
  if (cached?.tokens.length) return { ...cached, source: "Last cached prices" };
  return { tokens: [] as TokenInfo[], source: "unavailable" };
}

export async function marketToken(mint: string) {
  const key = `token:${mint}`;
  try {
    const token = await getToken(mint);
    if (token?.mint && token.price != null) return remember(key, { token, source: "Vibed Terminal" });
    if (token?.mint) {
      const gecko = await geckoToken(mint).catch(() => null);
      if (gecko?.price != null) {
        return remember(key, { token: { ...token, ...gecko, price: gecko.price }, source: "GeckoTerminal" });
      }
      return remember(key, { token, source: "Vibed Terminal" });
    }
  } catch {
    // Fall through.
  }
  try {
    const token = await geckoToken(mint);
    if (token) return remember(key, { token, source: "GeckoTerminal" });
  } catch {
    // Fall through.
  }
  const cached = recalled<{ token: TokenInfo | null; source: string }>(key);
  if (cached?.token) return { ...cached, source: "Last cached prices" };
  return { token: null, source: "unavailable" };
}

export async function marketCandles(mint: string, tf: string) {
  const key = `candles:${mint}:${tf}`;
  try {
    const candles = await getCandles(mint, tf);
    if (candles.length) return remember(key, { candles, source: "Vibed Terminal" });
  } catch {
    // Fall through.
  }
  try {
    const candles = await geckoCandles(mint, tf);
    if (candles.length) return remember(key, { candles, source: "GeckoTerminal" });
  } catch {
    // Fall through.
  }
  const cached = recalled<{ candles: Candle[]; source: string }>(key);
  if (cached?.candles.length) return { ...cached, source: "Last cached prices" };
  return { candles: [] as Candle[], source: "unavailable" };
}

export async function marketTrades(mint: string) {
  const key = `trades:${mint}`;
  try {
    const trades = await getTrades(mint);
    if (trades.length) return remember(key, { trades, source: "Vibed Terminal" });
  } catch {
    // Fall through.
  }
  try {
    const trades = await geckoTrades(mint);
    if (trades.length) return remember(key, { trades, source: "GeckoTerminal" });
  } catch {
    // Fall through.
  }
  const cached = recalled<{ trades: Trade[]; source: string }>(key);
  if (cached?.trades.length) return { ...cached, source: "Last cached prices" };
  return { trades: [] as Trade[], source: "unavailable" };
}

export async function marketHolders(mint: string) {
  const key = `holders:${mint}`;
  try {
    const holders = await getHolders(mint);
    if (holders.some((h) => h.pct != null)) return remember(key, { holders, source: "Vibed Terminal" });
    if (holders.length) {
      const supply = holders.reduce((sum, h) => sum + (h.amount || 0), 0);
      return remember(key, {
        holders: holders.map((h) => ({
          ...h,
          pct: h.pct ?? (supply ? (h.amount / supply) * 100 : 0),
        })),
        source: "Vibed Terminal",
      });
    }
  } catch {
    // Fall through.
  }
  try {
    const holders = await rpcHolders(mint);
    if (holders.length) return remember(key, { holders, source: "Solana RPC" });
  } catch {
    // Fall through.
  }
  const cached = recalled<{ holders: Holder[]; source: string }>(key);
  if (cached?.holders.length) return { ...cached, source: "Last cached prices" };
  return { holders: [] as Holder[], source: "unavailable" };
}

export async function marketPrices(mints: string[]) {
  const unique = [...new Set(mints)];
  const map = new Map<string, number>();
  try {
    const listed = await marketTokens();
    for (const token of listed.tokens) {
      if (token.price != null && Number.isFinite(token.price)) map.set(token.mint, token.price);
    }
  } catch {
    // Keep going with direct price lookups.
  }
  const missing = unique.filter((mint) => !map.has(mint));
  if (missing.length) {
    try {
      const prices = await geckoPrices(missing);
      for (const [mint, price] of prices) map.set(mint, price);
    } catch {
      // Fall through to per-token lookups.
    }
  }
  await Promise.all(
    unique
      .filter((mint) => !map.has(mint))
      .map(async (mint) => {
        try {
          const result = await marketToken(mint);
          if (result.token?.price != null) map.set(mint, result.token.price);
        } catch {
          // Leave the price empty.
        }
      }),
  );
  if (map.size) remember("prices", [...map.entries()]);
  else {
    const cached = recalled<[string, number][]>("prices");
    for (const [mint, price] of cached ?? []) {
      if (unique.includes(mint)) map.set(mint, price);
    }
  }
  return map;
}
