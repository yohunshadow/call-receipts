import type { Candle, Holder, TokenInfo, Trade } from "./types";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const WIF = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";
const VIBED = "3maK8amcCxaCg21BBdMyJeBjcUcWcLDzMNmAG8nupump";

function spark(start: number, end: number, points = 24) {
  return Array.from({ length: points }, (_, i) => {
    const t = i / (points - 1);
    const wave = Math.sin(i * 0.7) * (end - start) * 0.08;
    return start + (end - start) * t + wave;
  });
}

export const DEMO_TOKENS: TokenInfo[] = [
  {
    mint: BONK,
    symbol: "BONK",
    name: "Bonk",
    price: 0.00000192,
    change24h: 3.4,
    mcap: 168000000,
    liquidity: 1260000,
    volume24h: 190000,
    spark: spark(0.0000017, 0.00000192),
  },
  {
    mint: WIF,
    symbol: "WIF",
    name: "dogwifhat",
    price: 0.134,
    change24h: -1.8,
    mcap: 134000000,
    liquidity: 8200000,
    volume24h: 4100000,
    spark: spark(0.128, 0.134),
  },
  {
    mint: VIBED,
    symbol: "Vibed",
    name: "Vibed",
    price: 0.0000205,
    change24h: 2.1,
    mcap: 2050000,
    liquidity: 180000,
    volume24h: 42000,
    spark: spark(0.0000194, 0.0000205),
  },
];

export function demoToken(mint: string) {
  return DEMO_TOKENS.find((token) => token.mint === mint) ?? null;
}

export function demoSearch(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return DEMO_TOKENS;
  return DEMO_TOKENS.filter(
    (token) =>
      token.mint.toLowerCase() === q ||
      token.symbol.toLowerCase().includes(q) ||
      token.name.toLowerCase().includes(q),
  );
}

function stepSeconds(tf: string) {
  if (tf === "1m") return 60;
  if (tf === "5m") return 300;
  if (tf === "15m") return 900;
  if (tf === "1h") return 3600;
  if (tf === "4h") return 14400;
  return 86400;
}

export function demoCandles(mint: string, tf: string): Candle[] {
  const token = demoToken(mint);
  if (!token || token.price == null) return [];
  const price = token.price;
  const step = stepSeconds(tf);
  const end = Math.floor(Date.parse("2026-12-31T16:00:00.000Z") / 1000);
  const start = token.spark?.[0] ?? price * 0.96;
  return Array.from({ length: 48 }, (_, i) => {
    const t = end - (47 - i) * step;
    const base = start + ((price - start) * i) / 47;
    const wobble = Math.sin(i * 0.55) * price * 0.012;
    const open = base;
    const close = base + wobble;
    return {
      t,
      o: open,
      h: Math.max(open, close) * 1.006,
      l: Math.min(open, close) * 0.994,
      c: close,
      v: 1200 + i * 17,
    };
  });
}

export function demoTrades(mint: string): Trade[] {
  const token = demoToken(mint);
  if (!token || token.price == null) return [];
  const price = token.price;
  return Array.from({ length: 8 }, (_, i) => ({
    id: `demo_trade_${token.symbol}_${i}`,
    side: i % 3 === 0 ? "sell" : "buy",
    usd: 80 + i * 35,
    amount: (80 + i * 35) / price,
    price,
    wallet: `DemoWallet${i}111111111111111111111111111`,
    tx: `demo-trade-${i}`,
    at: new Date(Date.parse("2026-12-31T15:00:00.000Z") + i * 90_000).toISOString(),
  }));
}

export function demoHolders(mint: string): Holder[] {
  const token = demoToken(mint);
  if (!token) return [];
  const shares = [8.4, 6.1, 4.8, 3.9, 3.2, 2.7, 2.1, 1.8];
  return shares.map((pct, i) => ({
    wallet: `DemoHolder${i}1111111111111111111111111111`,
    amount: pct * 1_000_000,
    pct,
  }));
}

export function demoPrice(mint: string) {
  return demoToken(mint)?.price ?? null;
}
