"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Sparkline } from "@/components/Sparkline";
import { formatMoneyCompact, formatPct, formatUsd } from "@/lib/format";
import type { TokenInfo } from "@/lib/types";

export default function TokensPage() {
  const [tokens, setTokens] = useState<TokenInfo[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [source, setSource] = useState("");
  const [loading, setLoading] = useState(true);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    const demoMode = new URLSearchParams(window.location.search).get("demo") === "1";
    setDemo(demoMode);
    const path = q.trim().length >= 2 ? `/search?q=${encodeURIComponent(q.trim())}` : "/tokens";
    const cacheKey = `tokens:${demoMode ? "demo:" : ""}${path}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const data = JSON.parse(cached);
        setTokens(data.tokens ?? []);
        setSource(data.source || "Vibed Terminal");
        setLoading(false);
      } else {
        setLoading(true);
      }
    } catch {
      setLoading(true);
    }
    fetch(`/api/terminal?path=${encodeURIComponent(path)}${demoMode ? "&demo=1" : ""}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Could not load tokens.");
        setTokens(data.tokens ?? []);
        setSource(data.source || "Vibed Terminal");
        setError("");
        try { sessionStorage.setItem(cacheKey, JSON.stringify(data)); } catch { /* ignore quota */ }
      })
      .catch(() => {
        setError("");
        setSource((current) => current || "unavailable");
      })
      .finally(() => setLoading(false));
  }, [q]);

  return (
    <main className="page page-wide">
      <p className="mono">Token desk</p>
      <h1 className="section-title">The desk</h1>
      <p className="lede">Live Solana tokens. Open one to read the chart, the holder check, and the calls already on record.</p>
      <div className="field" style={{ maxWidth: 420, margin: "22px 0" }}>
        <label htmlFor="q">Search</label>
        <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, symbol, or mint" />
      </div>
      {source ? <p className="source-note">Prices from {source}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <div className="token-head mono">
        <span />
        <span>Token</span>
        <span>Price</span>
        <span>24h</span>
        <span>Chart</span>
      </div>
      {loading && !tokens.length
        ? [0, 1, 2, 3, 4].map((i) => <div className="token-row" key={i}><div className="skeleton" style={{ gridColumn: "1 / -1", height: 40 }} /></div>)
        : null}
      {tokens.slice(0, 40).map((token) => (
        <Link className="token-row" key={token.mint} href={`/tokens/${token.mint}${demo ? "?demo=1" : ""}`}>
          {token.logo ? <img src={token.logo} alt="" /> : <span className="avatar-fallback">{token.symbol.slice(0, 1)}</span>}
          <span className="token-id">
            <strong>{token.symbol}</strong>
            <span className="muted">{token.name}</span>
            <span className="muted" style={{ fontSize: 12 }}>
              mcap {formatMoneyCompact(token.mcap)} · liq {formatMoneyCompact(token.liquidity)}
            </span>
          </span>
          <span className="price-line">{formatUsd(token.price)}</span>
          <span className={(token.change24h ?? 0) >= 0 ? "pos" : "neg"}>{formatPct(token.change24h)}</span>
          <Sparkline values={token.spark} />
        </Link>
      ))}
      {!loading && !tokens.length ? (
        <p className="muted">
          {source === "unavailable"
            ? "Prices are unavailable right now. The desk will fill when a source responds."
            : "No tokens matched that search."}
        </p>
      ) : null}
    </main>
  );
}
