"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatMoneyCompact, formatPct, formatUsd } from "@/lib/format";
import type { TokenInfo } from "@/lib/types";

export default function TokensPage() {
  const [tokens, setTokens] = useState<TokenInfo[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const path = q.trim().length >= 2 ? `/search?q=${encodeURIComponent(q.trim())}` : "/tokens";
    fetch(`/api/terminal?path=${encodeURIComponent(path)}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Could not load tokens.");
        setTokens(data.tokens ?? []);
      })
      .catch((err) => setError(err.message));
  }, [q]);

  return (
    <main className="page">
      <h1 className="section-title">The desk</h1>
      <p className="lede">Live Solana tokens from Vibed Terminal. Open one to read the chart, the holder check, and the calls already on record.</p>
      <div className="field" style={{ maxWidth: 420, margin: "22px 0" }}>
        <label htmlFor="q">Search</label>
        <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, symbol, or mint" />
      </div>
      {error ? <p className="error">{error}</p> : null}
      <div className="list">
        {tokens.slice(0, 40).map((token) => (
          <Link className="item" key={token.mint} href={`/tokens/${token.mint}`}>
            <span>
              <strong>{token.symbol}</strong>
              <span className="muted"> {token.name}</span>
            </span>
            <span className="price-line">
              {formatUsd(token.price)}{" "}
              <span className={(token.change24h ?? 0) >= 0 ? "pos" : "neg"}>{formatPct(token.change24h)}</span>
              <span className="muted"> · {formatMoneyCompact(token.mcap)}</span>
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
