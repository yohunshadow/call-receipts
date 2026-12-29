import Link from "next/link";
import { GlassCard } from "@/components/GlassCard";
import { ReceiptCard } from "@/components/ReceiptCard";
import { allCalls, leaderboard } from "@/lib/performance";
import { formatPct, formatUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const demo = (await searchParams).demo === "1";
  const { views } = await allCalls(true);
  const board = await leaderboard({ includeDemo: true, weekly: true });
  const latest = views[0];
  const lead = board[0];
  const desk = demo ? "/tokens?demo=1" : "/tokens";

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
          {latest ? `${latest.symbol} ${formatUsd(latest.currentPrice)}` : "Waiting for a print"}
        </div>
        <div className="poster-stage">
          <GlassCard variant="hero" />
          <div className="print-slip print-in">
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
          </div>
        </div>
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
          <Link className="btn mint" href={desk}>
            Open the desk
          </Link>
        </div>
        <div className="hint mono">Drag to orbit · 360°</div>
      </section>

      <section className="page page-wide">
        <h2 className="section-title">Latest receipts</h2>
        <p className="lede">
          Sample calls use real tokens and live prices. They stay labeled and separate from wallet-signed calls.
        </p>
        <div className="grid-3" style={{ marginTop: 28 }}>
          {views.slice(0, 3).map((call) => (
            <ReceiptCard key={call.id} call={call} print />
          ))}
        </div>
      </section>
    </main>
  );
}
