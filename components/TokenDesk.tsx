"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CandleChart } from "./CandleChart";
import { ReceiptCard } from "./ReceiptCard";
import { formatMoneyCompact, formatPct, formatUsd, shortWallet, solscanTx } from "@/lib/format";
import type { CallView, Holder, TokenInfo, Trade } from "@/lib/types";

export function TokenDesk({ mint, demo = false }: { mint: string; demo?: boolean }) {
  const { publicKey, signTransaction } = useWallet();
  const [token, setToken] = useState<TokenInfo | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [holders, setHolders] = useState<Holder[]>([]);
  const [calls, setCalls] = useState<CallView[]>([]);
  const [tradeSource, setTradeSource] = useState("");
  const [holderSource, setHolderSource] = useState("");
  const [usd, setUsd] = useState("25");
  const [check, setCheck] = useState<string>("");
  const [quoteText, setQuoteText] = useState("");
  const [txSig, setTxSig] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const demoQ = demo ? "&demo=1" : "";
        const [t, tr, h, c] = await Promise.all([
          fetch(`/api/terminal?path=${encodeURIComponent(`/tokens/${mint}`)}${demoQ}`).then((r) => r.json()),
          fetch(`/api/terminal?path=${encodeURIComponent(`/tokens/${mint}/trades`)}${demoQ}`).then((r) => r.json()),
          fetch(`/api/terminal?path=${encodeURIComponent(`/tokens/${mint}/holders`)}${demoQ}`).then((r) => r.json()),
          fetch(`/api/calls?mint=${mint}&demo=1`).then((r) => r.json()),
        ]);
        if (!alive) return;
        setToken(t.token ?? (t.mint ? t : null));
        setTrades(tr.trades ?? []);
        setHolders(h.holders ?? []);
        setTradeSource(tr.source || "");
        setHolderSource(h.source || "");
        setCalls(c.calls ?? []);
      } catch {
        if (alive) setError("Could not load this token.");
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, [mint, demo]);

  const holderShare = (holder: Holder) => {
    if (holder.pct != null && Number.isFinite(Number(holder.pct))) return Number(holder.pct);
    return null;
  };
  const top10 = useMemo(
    () => holders.slice(0, 10).reduce((sum, h) => sum + (holderShare(h) || 0), 0),
    [holders],
  );
  const largeSells = trades.filter((t) => t.side === "sell" && t.usd >= 1000).length;

  async function runCheck() {
    setError("");
    const wallet = publicKey?.toBase58() || "11111111111111111111111111111111";
    try {
      const buy = await fetch("/api/terminal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: "/quote",
          payload: { wallet, mint, side: "buy", usd: Number(usd) || 25 },
        }),
      }).then((r) => r.json());
      if (buy.error || !buy.quote?.amountOut) throw new Error(buy.error || "The buy quote did not return a size.");
      const amountOut = buy.quote?.amountOut;
      const sellRes = await fetch("/api/terminal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: "/quote",
          payload: { wallet, mint, side: "sell", amount: String(amountOut) },
        }),
      });
      const sell = await sellRes.json();
      if (!sellRes.ok || sell.error || !sell.quote?.amountOut) {
        throw new Error(sell.error || "The sell quote is busy. Try the check again in a moment.");
      }
      const spent = Number(usd) || 25;
      const back = Number(sell.quote.amountOut) / 1e6;
      const loss = spent - back;
      setCheck(
        `Top 10 holders own ${top10.toFixed(1)}% of supply. Liquidity is ${formatMoneyCompact(token?.liquidity)}. ${largeSells} large sells showed up in the latest tape. Buying $${spent} and selling at once would return about ${formatUsd(back)}, a ${formatUsd(loss)} gap. This is not financial advice.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not price that trade.");
    }
  }

  async function trade(side: "buy" | "sell") {
    if (!publicKey || !signTransaction) {
      setError("Connect a wallet to trade.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const wallet = publicKey.toBase58();
      const payload =
        side === "buy"
          ? { wallet, mint, side, usd: Number(usd) || 25 }
          : { wallet, mint, side, amount: String(Math.round((token?.decimals ? 10 ** token.decimals : 1) * 1)) };
      const quoted = await fetch("/api/terminal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: "/quote", payload }),
      }).then((r) => r.json());
      if (quoted.error || !quoted.quote) throw new Error(quoted.error || "Could not quote that trade.");
      setQuoteText(
        side === "buy"
          ? `Quote ready. You would receive about ${quoted.quote.amountOut} base units.`
          : `Quote ready. You would receive about ${formatUsd(Number(quoted.quote.amountOut) / 1e6)}.`,
      );
      const built = await fetch("/api/terminal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: "/build", payload }),
      }).then((r) => r.json());
      if (built.error || !built.transaction) throw new Error(built.error || "Could not build that trade.");
      const raw = Uint8Array.from(atob(built.transaction), (c) => c.charCodeAt(0));
      const { VersionedTransaction } = await import("@solana/web3.js");
      const tx = VersionedTransaction.deserialize(raw);
      const signed = await signTransaction(tx);
      const submitted = await fetch("/api/terminal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: "/submit",
          payload: {
            wallet,
            mint,
            signed_transaction: btoa(String.fromCharCode(...signed.serialize())),
            fingerprint: built.fingerprint,
          },
        }),
      }).then((r) => r.json());
      if (submitted.error) throw new Error(submitted.error);
      setTxSig(submitted.signature);
      setQuoteText(`Trade sent. Signature ${submitted.signature}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trade failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page page-wide">
      <div className="caller-cell">
        {token?.logo ? <img src={token.logo} alt="" className="avatar" /> : <span className="avatar-fallback">{(token?.symbol || "T").slice(0, 1)}</span>}
        <div>
          <div className="mono">{token?.name ?? "Token"}</div>
          <h1 className="section-title" style={{ marginBottom: 0 }}>{token?.symbol ?? "…"}</h1>
        </div>
      </div>
      <p className="price-line">
        {formatUsd(token?.price)}{" "}
        <span className={(token?.change24h ?? 0) >= 0 ? "pos" : "neg"}>{formatPct(token?.change24h)}</span>
        {"  "}mcap {formatMoneyCompact(token?.mcap)} · liq {formatMoneyCompact(token?.liquidity)}
      </p>
      <div className="grid-2" style={{ marginTop: 24 }}>
        <div className="stack">
          <CandleChart mint={mint} calls={calls} demo={demo} />
          <div className="card-plain">
            <h2 className="display" style={{ marginTop: 0, fontSize: 28 }}>Before you buy</h2>
            <p className="muted">A plain-language check. Not financial advice.</p>
            <button className="btn mint" type="button" onClick={runCheck}>Run the check</button>
            {check ? <p>{check}</p> : null}
          </div>
          <div className="card-plain">
            <h2 className="display" style={{ marginTop: 0, fontSize: 28 }}>Latest trades</h2>
            {tradeSource ? <p className="source-note">Trades from {tradeSource}</p> : null}
            {trades.length === 0 ? <p className="muted">No trades are available yet. The panel will fill when a source responds.</p> : null}
            <table className="table">
              <thead><tr><th>Side</th><th>USD</th><th>Wallet</th></tr></thead>
              <tbody>
                {trades.slice(0, 8).map((t) => (
                  <tr key={t.id}>
                    <td className={t.side === "buy" ? "pos" : "neg"}>{t.side}</td>
                    <td>{formatUsd(t.usd)}</td>
                    <td>{shortWallet(t.wallet)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="stack">
          <div className="card-plain">
            <p className="mono">Trade panel</p>
            <h2 className="display" style={{ marginTop: 8, fontSize: 32 }}>Buy or sell</h2>
            <div className="field">
              <label htmlFor="usd">USDC to spend</label>
              <input id="usd" value={usd} onChange={(e) => setUsd(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="btn mint" disabled={busy} type="button" onClick={() => trade("buy")}>Buy</button>
              <button className="btn ghost" disabled={busy} type="button" onClick={() => trade("sell")}>Sell</button>
            </div>
            {quoteText ? <p>{quoteText}</p> : null}
            {txSig ? <p><a href={solscanTx(txSig)} target="_blank" rel="noreferrer">View on Solscan</a></p> : null}
            {error ? <p className="error">{error}</p> : null}
            <p style={{ marginTop: 16 }}>
              <Link className="btn purple" href={`/calls/new?mint=${mint}`}>Post a call</Link>
            </p>
          </div>
          <div className="card-plain">
            <h2 className="display" style={{ marginTop: 0, fontSize: 28 }}>Top holders</h2>
            {holderSource ? <p className="source-note">Holders from {holderSource}</p> : null}
            {holders.length === 0 ? <p className="muted">Holder data is loading or unavailable. This panel stays visible either way.</p> : null}
            <table className="table">
              <thead><tr><th>Wallet</th><th>Share</th></tr></thead>
              <tbody>
                {holders.slice(0, 8).map((h) => (
                  <tr key={h.wallet}>
                    <td>{shortWallet(h.wallet)}</td>
                    <td>{holderShare(h) == null ? "—" : `${holderShare(h)!.toFixed(2)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="stack">
            {calls.slice(0, 3).map((call) => (
              <ReceiptCard key={call.id} call={call} />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
