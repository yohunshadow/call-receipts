"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { MiniChart } from "@/components/MiniChart";
import { formatPct, formatTime, formatUsd, shortWallet } from "@/lib/format";
import type { CallView } from "@/lib/types";

export default function CallPage() {
  const { id } = useParams<{ id: string }>();
  const [call, setCall] = useState<CallView | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetch(`/api/calls/${id}?demo=1`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error("missing");
        setCall(data.call ?? data);
      })
      .catch(() => setMissing(true));
  }, [id]);

  if (missing) {
    return (
      <main className="page">
        <h1 className="section-title">Call not found</h1>
      </main>
    );
  }
  if (!call) {
    return (
      <main className="page">
        <div className="skeleton" style={{ height: 280 }} />
      </main>
    );
  }

  return (
    <main className="page">
      <p className="mono">{call.demo ? "Sample call" : "Signed call"}</p>
      <h1 className="section-title">{call.symbol} receipt</h1>
      <div className="grid-2" style={{ marginTop: 28 }}>
        <article className="receipt">
          <div className="mono">Collectible receipt</div>
          <h3>{call.symbol}</h3>
          <p className="muted">{call.name}</p>
          <div className={`return-hero ${(call.returnPct ?? 0) >= 0 ? "pos" : "neg"}`}>
            {formatPct(call.returnPct)}
          </div>
          <div className="row"><span>Caller</span><span>{call.callerName}</span></div>
          <div className="row"><span>Wallet</span><span>{shortWallet(call.wallet, 6)}</span></div>
          <div className="row"><span>Entry</span><span>{formatUsd(call.entryPrice)}</span></div>
          <div className="row"><span>Now</span><span>{formatUsd(call.currentPrice)}</span></div>
          <div className="row"><span>Locked</span><span>{formatTime(call.entryAt)}</span></div>
          {call.note ? <p>{call.note}</p> : null}
          <MiniChart mint={call.mint} entry={call.entryPrice} demo={call.demo} />
        </article>
        <div className="card-plain stack">
          <p>Caller <Link href={`/callers/${call.wallet}?demo=1`}>{call.callerName}</Link></p>
          <p>{call.demo ? "Sample call. Not wallet-signed." : "Wallet signature checked on the server."}</p>
          <a className="btn mint" href={`/api/og/call/${call.id}?download=1`}>Download PNG</a>
          <Link className="btn ghost" href={`/tokens/${call.mint}`}>Open token</Link>
        </div>
      </div>
    </main>
  );
}
