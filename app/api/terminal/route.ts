import { NextResponse } from "next/server";
import { marketCandles, marketHolders, marketSearch, marketToken, marketTokens, marketTrades } from "@/lib/market";
import { terminalFetch } from "@/lib/terminal";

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
  const path = new URL(req.url).searchParams.get("path") || "";
  if (!ALLOWED_GET.some((re) => re.test(path))) {
    return NextResponse.json({ error: "That terminal path is not allowed." }, { status: 400 });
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
  } catch (err) {
    const status = (err as { status?: number }).status || 502;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terminal request failed" },
      { status },
    );
  }
}

export async function POST(req: Request) {
  const body = (await req.json()) as { path?: string; payload?: unknown };
  const path = body.path || "";
  if (path !== "/quote" && path !== "/build" && path !== "/submit") {
    return NextResponse.json({ error: "That terminal path is not allowed." }, { status: 400 });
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
