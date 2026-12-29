import Link from "next/link";
import { GlassCard } from "@/components/GlassCard";
import { ReceiptCard } from "@/components/ReceiptCard";
import { allCalls, leaderboard } from "@/lib/performance";
import { formatPct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const demo = (await searchParams).demo === "1";
  const { views } = await allCalls(true);
  const board = await leaderboard({ includeDemo: true, weekly: true });
  const latest = views.slice(0, 3);
  const lead = board[0];

  return (
    <main className="page page-wide">
      <section className="hero">
        <div className="hero-copy">
          <div className="corner tl">Solana social trading</div>
          <h1 className="hero-title">
            Every call leaves a <em>receipt.</em>
          </h1>
          <p className="lede">
            Post a token call with your wallet. The price and time lock in, and nobody can edit or delete it.
            Safe Pocket keeps spending USDC on a separate virtual card.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 24, flexWrap: "wrap" }}>
            <Link className="btn mint" href={demo ? "/tokens?demo=1" : "/tokens"}>
              Open the desk
            </Link>
            <Link className="btn ghost" href="/?demo=1">
              Explore sample calls
            </Link>
          </div>
        </div>
        <div>
          <GlassCard />
          <div className="receipt print-in" style={{ marginTop: 18 }}>
            <div className="mono">Live print</div>
            <div className="row"><span>Latest call</span><span>{latest[0]?.symbol ?? "—"}</span></div>
            <div className="row"><span>Return</span><span>{formatPct(latest[0]?.returnPct)}</span></div>
            <div className="row"><span>Weekly lead</span><span>{lead?.name ?? "—"}</span></div>
            <div className="row"><span>Lead return</span><span>{formatPct(lead?.avgReturn)}</span></div>
          </div>
        </div>
      </section>

      <section style={{ marginTop: 48 }}>
        <h2 className="section-title">Latest receipts</h2>
        <p className="lede">Sample calls use real tokens and live prices. They are labeled and kept apart from wallet-signed calls.</p>
        <div className="grid-3" style={{ marginTop: 20 }}>
          {latest.map((call) => (
            <ReceiptCard key={call.id} call={call} print />
          ))}
        </div>
      </section>
    </main>
  );
}
