import { NextResponse } from "next/server";
import { demoCandles, demoHolders, demoSearch, demoToken, demoTrades, DEMO_TOKENS } from "@/lib/demo-market";
import { marketCandles, marketHolders, marketSearch, marketToken, marketTokens, marketTrades } from "@/lib/market";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { currentWallet } from "@/lib/session";
import { terminalFetch } from "@/lib/terminal";

function limited(req: Request, kind: "get" | "post") {
  const ip = clientIp(req);
  const result = rateLimit(`terminal:${kind}:${ip}`, kind === "get" ? 90 : 30, 60_000);
  if (result.ok) return null;
  return NextResponse.json(
    { error: "Too many terminal requests. Wait a moment and try again." },
    { status: 429, headers: { "Retry-After": String(result.retryAfter || 60) } },
  );
}

const ALLOWED_GET = [
  /^\/config$/,
  /^\/tokens$/,
  /^\/search\?q=/,
  /^\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  /^\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}\/candles\?tf=(1m|5m|15m|1h|4h|1D)$/,
  /^\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}\/trades$/,
  /^\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}\/holders$/,
];

export async function GET(req: Request) {
  const blocked = limited(req, "get");
  if (blocked) return blocked;
  const url = new URL(req.url);
  const path = url.searchParams.get("path") || "";
  const demo = url.searchParams.get("demo") === "1";
  if (!ALLOWED_GET.some((re) => re.test(path))) {
    return NextResponse.json({ error: "That terminal path is not allowed." }, { status: 400 });
  }
  if (demo) {
    if (path === "/tokens") return NextResponse.json({ tokens: DEMO_TOKENS, source: "Demo sample" });
    if (path.startsWith("/search?q=")) {
      return NextResponse.json({
        tokens: demoSearch(decodeURIComponent(path.slice("/search?q=".length))),
        source: "Demo sample",
      });
    }
    const demoTokenMatch = path.match(/^\/tokens\/([1-9A-HJ-NP-Za-km-z]{32,44})$/);
    if (demoTokenMatch) {
      const token = demoToken(demoTokenMatch[1]);
      return NextResponse.json({ token, source: token ? "Demo sample" : "unavailable" });
    }
    const demoCandleMatch = path.match(/^\/tokens\/([1-9A-HJ-NP-Za-km-z]{32,44})\/candles\?tf=(1m|5m|15m|1h|4h|1D)$/);
    if (demoCandleMatch) {
      return NextResponse.json({ candles: demoCandles(demoCandleMatch[1], demoCandleMatch[2]), source: "Demo sample" });
    }
    const demoTradeMatch = path.match(/^\/tokens\/([1-9A-HJ-NP-Za-km-z]{32,44})\/trades$/);
    if (demoTradeMatch) return NextResponse.json({ trades: demoTrades(demoTradeMatch[1]), source: "Demo sample" });
    const demoHolderMatch = path.match(/^\/tokens\/([1-9A-HJ-NP-Za-km-z]{32,44})\/holders$/);
    if (demoHolderMatch) return NextResponse.json({ holders: demoHolders(demoHolderMatch[1]), source: "Demo sample" });
    return NextResponse.json({ source: "Demo sample" });
  }
  try {
    if (path === "/tokens") return NextResponse.json(await marketTokens());
    if (path.startsWith("/search?q=")) {
      return NextResponse.json(await marketSearch(decodeURIComponent(path.slice("/search?q=".length))));
    }
    const tokenMatch = path.match(/^\/tokens\/([1-9A-HJ-NP-Za-km-z]{32,44})$/);
    if (tokenMatch) return NextResponse.json(await marketToken(tokenMatch[1]));
    const candleMatch = path.match(/^\/tokens\/([1-9A-HJ-NP-Za-km-z]{32,44})\/candles\?tf=(1m|5m|15m|1h|4h|1D)$/);
    if (candleMatch) return NextResponse.json(await marketCandles(candleMatch[1], candleMatch[2]));
    const tradeMatch = path.match(/^\/tokens\/([1-9A-HJ-NP-Za-km-z]{32,44})\/trades$/);
    if (tradeMatch) return NextResponse.json(await marketTrades(tradeMatch[1]));
    const holderMatch = path.match(/^\/tokens\/([1-9A-HJ-NP-Za-km-z]{32,44})\/holders$/);
    if (holderMatch) return NextResponse.json(await marketHolders(holderMatch[1]));
    const data = await terminalFetch(path);
    return NextResponse.json(data);
  } catch {
    if (path === "/tokens" || path.startsWith("/search?q=")) {
      return NextResponse.json({ tokens: [], source: "unavailable" });
    }
    if (/\/candles\?/.test(path)) return NextResponse.json({ candles: [], source: "unavailable" });
    if (path.endsWith("/trades")) return NextResponse.json({ trades: [], source: "unavailable" });
    if (path.endsWith("/holders")) return NextResponse.json({ holders: [], source: "unavailable" });
    return NextResponse.json({ token: null, source: "unavailable" });
  }
}

export async function POST(req: Request) {
  const blocked = limited(req, "post");
  if (blocked) return blocked;
  const body = (await req.json()) as { path?: string; payload?: { wallet?: string } };
  const path = body.path || "";
  if (path !== "/quote" && path !== "/build" && path !== "/submit") {
    return NextResponse.json({ error: "That terminal path is not allowed." }, { status: 400 });
  }
  if (path === "/submit") {
    const wallet = await currentWallet();
    if (!wallet) {
      return NextResponse.json({ error: "Sign in with your wallet before submitting a trade." }, { status: 401 });
    }
    if (body.payload?.wallet && body.payload.wallet !== wallet) {
      return NextResponse.json({ error: "That trade does not match the signed-in wallet." }, { status: 403 });
    }
  }
  try {
    const data = await terminalFetch(path, {
      method: "POST",
      body: JSON.stringify(body.payload ?? {}),
    });
    return NextResponse.json(data);
  } catch (err) {
    const status = (err as { status?: number }).status || 502;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terminal request failed" },
      { status },
    );
  }
}
