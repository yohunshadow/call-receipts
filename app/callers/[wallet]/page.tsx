import { ReceiptCard } from "@/components/ReceiptCard";
import { callerProfile } from "@/lib/performance";
import { formatPct, shortWallet } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CallerPage({
  params,
}: {
  params: Promise<{ wallet: string }>;
}) {
  const { wallet } = await params;
  const profile = await callerProfile(wallet, true);
  if (!profile) {
    return (
      <main className="page">
        <h1 className="section-title">Caller not found</h1>
      </main>
    );
  }
  return (
    <main className="page">
      {profile.demo ? <p className="banner">Sample caller. Live prices on real tokens.</p> : null}
      <h1 className="section-title">{profile.name}</h1>
      <p className="lede">{shortWallet(profile.wallet, 6)}</p>
      <div className="grid-3" style={{ margin: "24px 0" }}>
        <div className="receipt"><div className="mono">Win rate</div><h3>{profile.winRate.toFixed(0)}%</h3></div>
        <div className="receipt"><div className="mono">Average return</div><h3>{formatPct(profile.avgReturn)}</h3></div>
        <div className="receipt"><div className="mono">Calls</div><h3>{profile.calls}</h3></div>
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
