"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ReceiptCard } from "@/components/ReceiptCard";
import { formatPct, shortWallet } from "@/lib/format";
import type { CallerStats } from "@/lib/types";

export default function CallerPage() {
  const { wallet } = useParams<{ wallet: string }>();
  const [profile, setProfile] = useState<CallerStats | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetch(`/api/callers/${wallet}?demo=1`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error("missing");
        setProfile(data.profile ?? data);
      })
      .catch(() => setMissing(true));
  }, [wallet]);

  if (missing) {
    return (
      <main className="page">
        <h1 className="section-title">Caller not found</h1>
      </main>
    );
  }
  if (!profile) {
    return (
      <main className="page">
        <div className="skeleton" style={{ height: 220 }} />
      </main>
    );
  }
  return (
    <main className="page">
      {profile.demo ? <p className="banner">Sample caller. Live prices on real tokens.</p> : null}
      <div className="caller-cell">
        <span className="avatar-fallback">{profile.name.slice(0, 1)}</span>
        <div>
          <h1 className="section-title" style={{ marginBottom: 0 }}>{profile.name}</h1>
          <p className="lede">{shortWallet(profile.wallet, 6)}</p>
        </div>
      </div>
      <div className="stat-row">
        <div className="stat"><span className="mono">Win rate</span><b>{profile.winRate.toFixed(0)}%</b></div>
        <div className="stat"><span className="mono">Average return</span><b>{formatPct(profile.avgReturn)}</b></div>
        <div className="stat"><span className="mono">Calls</span><b>{profile.calls}</b></div>
      </div>
      <a className="btn mint" href={`/api/og/caller/${profile.wallet}?download=1`}>Download PNG</a>
      <div className="grid-3" style={{ marginTop: 24 }}>
        {profile.history.map((call) => (
          <ReceiptCard key={call.id} call={call} />
        ))}
      </div>
    </main>
  );
}
