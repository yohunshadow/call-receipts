import Link from "next/link";
import { ReceiptCard } from "@/components/ReceiptCard";
import { demoCall, isDemoId } from "@/lib/demo";
import { allCalls } from "@/lib/performance";
import { shortWallet } from "@/lib/format";
import { readOnlyDb } from "@/lib/store";
import { verifySignature } from "@/lib/solana";

export const dynamic = "force-dynamic";

export default async function CallPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = await readOnlyDb();
  const raw = isDemoId(id) ? demoCall(id) : db.calls[id];
  if (!raw) {
    return (
      <main className="page">
        <h1 className="section-title">Call not found</h1>
      </main>
    );
  }
  const { views } = await allCalls(true);
  const call = views.find((c) => c.id === id)!;
  const verified = call.demo ? false : verifySignature(call.wallet, call.message, call.signature);

  return (
    <main className="page">
      <p className="mono">{call.demo ? "Sample call" : "Signed call"}</p>
      <h1 className="section-title">{call.symbol} receipt</h1>
      <div className="grid-2" style={{ marginTop: 28 }}>
        <ReceiptCard call={call} print />
        <div className="card-plain tint-purple stack">
          <p>Caller <Link href={`/callers/${call.wallet}?demo=1`}>{call.callerName}</Link></p>
          <p>Wallet {shortWallet(call.wallet, 6)}</p>
          <p>{call.demo ? "Sample call. Not wallet-signed." : verified ? "Signature verified." : "Signature could not be verified."}</p>
          <p className="muted" style={{ wordBreak: "break-all" }}>{call.signature}</p>
          <a className="btn mint" href={`/api/og/call/${call.id}?download=1`}>Download PNG</a>
          <Link className="btn ghost" href={`/tokens/${call.mint}`}>Open token</Link>
        </div>
      </div>
    </main>
  );
}
