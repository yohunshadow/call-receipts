import { DEMO_CALLS, DEMO_USERS, demoUser, isDemoId } from "./demo";
import { getToken, listTokens } from "./terminal";
import { readOnlyDb } from "./store";
import type { Call, CallView, CallerStats, TokenInfo } from "./types";

async function priceMap(mints: string[]) {
  const unique = [...new Set(mints)];
  const map = new Map<string, number>();
  try {
    const tokens = await listTokens();
    for (const t of tokens) {
      if (t.price != null && Number.isFinite(t.price)) map.set(t.mint, t.price);
    }
  } catch {
    // Fall through to per-mint lookups.
  }
  await Promise.all(
    unique.map(async (mint) => {
      if (map.has(mint)) return;
      try {
        const token = await getToken(mint);
        if (token?.price != null) {
          map.set(mint, token.price);
          return;
        }
      } catch {
        // Fall through to the latest candle close.
      }
      try {
        const { getCandles } = await import("./terminal");
        const candles = await getCandles(mint, "1m");
        const last = candles.at(-1);
        if (last?.c != null) map.set(mint, last.c);
      } catch {
        // Leave price empty if the terminal is unavailable.
      }
    }),
  );
  return map;
}

function nameFor(wallet: string, users: Record<string, { name: string }>) {
  return demoUser(wallet)?.name || users[wallet]?.name || wallet.slice(0, 4);
}

export function viewCall(
  call: Call,
  prices: Map<string, number>,
  users: Record<string, { name: string }>,
  demo: boolean,
): CallView {
  const current = prices.get(call.mint) ?? null;
  const returnPct =
    current != null && call.entryPrice > 0
      ? ((current - call.entryPrice) / call.entryPrice) * 100
      : null;
  return {
    ...call,
    callerName: nameFor(call.wallet, users),
    currentPrice: current,
    returnPct,
    demo,
  };
}

export async function allCalls(includeDemo: boolean) {
  const db = await readOnlyDb();
  const live = Object.values(db.calls);
  const demo = includeDemo ? DEMO_CALLS : [];
  const prices = await priceMap([...live, ...demo].map((c) => c.mint));
  const views = [
    ...live.map((c) => viewCall(c, prices, db.users, false)),
    ...demo.map((c) => viewCall(c, prices, db.users, true)),
  ];
  views.sort((a, b) => +new Date(b.entryAt) - +new Date(a.entryAt));
  return { views, users: db.users, groups: db.groups, prices };
}

export function statsFor(
  wallet: string,
  history: CallView[],
  demo: boolean,
  name: string,
): CallerStats {
  const scored = history.filter((c) => c.returnPct != null);
  const wins = scored.filter((c) => (c.returnPct ?? 0) > 0).length;
  const avgReturn =
    scored.length === 0
      ? 0
      : scored.reduce((sum, c) => sum + (c.returnPct ?? 0), 0) / scored.length;
  return {
    wallet,
    name,
    demo,
    calls: history.length,
    wins,
    winRate: scored.length ? (wins / scored.length) * 100 : 0,
    avgReturn,
    history,
  };
}

export async function callerProfile(wallet: string, includeDemo: boolean) {
  const { views, users } = await allCalls(includeDemo);
  const history = views.filter((c) => c.wallet === wallet);
  const demo = Boolean(demoUser(wallet));
  if (!history.length && !users[wallet] && !demo) return null;
  return statsFor(
    wallet,
    history,
    demo,
    demoUser(wallet)?.name || users[wallet]?.name || wallet.slice(0, 6),
  );
}

export async function leaderboard(opts: {
  groupId?: string | null;
  includeDemo: boolean;
  weekly?: boolean;
}) {
  const { views } = await allCalls(opts.includeDemo);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const filtered = views.filter((c) => {
    if (opts.groupId && c.groupId !== opts.groupId) return false;
    if (opts.weekly !== false && +new Date(c.entryAt) < weekAgo) return false;
    return true;
  });
  const byWallet = new Map<string, CallView[]>();
  for (const call of filtered) {
    const list = byWallet.get(call.wallet) ?? [];
    list.push(call);
    byWallet.set(call.wallet, list);
  }
  const rows = [...byWallet.entries()].map(([wallet, history]) =>
    statsFor(
      wallet,
      history,
      history.every((c) => c.demo),
      history[0]?.callerName || wallet.slice(0, 6),
    ),
  );
  rows.sort((a, b) => b.avgReturn - a.avgReturn || b.winRate - a.winRate);
  return rows;
}

export async function tokenOrNull(mint: string): Promise<TokenInfo | null> {
  try {
    return await getToken(mint);
  } catch {
    return null;
  }
}

export { isDemoId, DEMO_USERS };
