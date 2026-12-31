"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GlassCard } from "@/components/GlassCard";
import { ReceiptCard } from "@/components/ReceiptCard";
import { formatPct, formatUsd } from "@/lib/format";
import type { CallView, CallerStats } from "@/lib/types";

export default function HomePage() {
  const [views, setViews] = useState<CallView[]>([]);
  const [lead, setLead] = useState<CallerStats | null>(null);

  useEffect(() => {
    fetch("/api/calls?demo=1")
      .then((r) => r.json())
      .then((d) => setViews(d.calls ?? []))
      .catch(() => setViews([]));
    fetch("/api/leaderboard?demo=1")
      .then((r) => r.json())
      .then((d) => setLead(d.rows?.[0] ?? null))
      .catch(() => setLead(null));
  }, []);

  const latest = views[0];

  return (
    <main>
      <section className="poster">
        <div className="poster-word" aria-hidden>
          CALLS
        </div>
        <div className="corner tl">
          Solana social trading
          <br />
          Permanent wallet-signed calls
        </div>
        <div className="corner tr">
          Live Vibed Terminal
          <br />
          {latest ? `${latest.symbol} ${formatUsd(latest.currentPrice)}` : "Loading the latest print"}
        </div>
        <div className="poster-stage">
          <GlassCard variant="hero" />
        </div>
        <aside className="print-slip" aria-label="Latest printed call">
          <div className="mono">Printed call</div>
          <div className="print-slip-title">{latest?.symbol ?? "No call yet"}</div>
          <div className="row">
            <span>Caller</span>
            <span>{latest?.callerName ?? "—"}</span>
          </div>
          <div className="row">
            <span>Entry</span>
            <span>{formatUsd(latest?.entryPrice)}</span>
          </div>
          <div className="row">
            <span>Now</span>
            <span>{formatUsd(latest?.currentPrice)}</span>
          </div>
          <div className="row">
            <span>Return</span>
            <span className={(latest?.returnPct ?? 0) >= 0 ? "pos" : "neg"}>
              {formatPct(latest?.returnPct)}
            </span>
          </div>
        </aside>
        <div className="poster-bl">
          <h1>
            Every call leaves a <em>receipt.</em>
          </h1>
          <p>
            Sign a token call with your wallet. The price and time lock in, and nobody can edit or delete it.
          </p>
        </div>
        <div className="poster-br">
          <div className="mono">Weekly lead {lead?.name ?? "—"}</div>
          <Link className="btn mint" href="/tokens?demo=1">
            Open the desk
          </Link>
        </div>
        <div className="hint mono">Drag to orbit · 360°</div>
        <div className="halftone" aria-hidden />
      </section>

      <section className="page page-wide">
        <h2 className="section-title">Latest receipts</h2>
        <p className="lede">
          Sample calls use real tokens and live prices. They stay labeled and separate from wallet-signed calls.
        </p>
        <div className="grid-3" style={{ marginTop: 28 }}>
          {views.length
            ? views.slice(0, 3).map((call) => <ReceiptCard key={call.id} call={call} print />)
            : [0, 1, 2].map((i) => (
                <div className="receipt" key={i}>
                  <div className="skeleton" style={{ height: 140 }} />
                </div>
              ))}
        </div>
      </section>
    </main>
  );
}
