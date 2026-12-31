import Link from "next/link";
import type { CallView } from "@/lib/types";
import { formatPct, formatTime, formatUsd, shortWallet } from "@/lib/format";

export function ReceiptCard({ call, print = false }: { call: CallView; print?: boolean }) {
  return (
    <article className={`receipt ${print ? "print-in" : ""}`}>
      <div className="mono">{call.demo ? "Sample call" : "Signed call"}</div>
      <h3>
        <Link href={`/calls/${call.id}${call.demo ? "?demo=1" : ""}`}>{call.symbol}</Link>
      </h3>
      <p className="muted" style={{ marginTop: 0 }}>
        {call.callerName} · {shortWallet(call.wallet)}
      </p>
      <div className="row"><span>Entry</span><span>{formatUsd(call.entryPrice)}</span></div>
      <div className="row"><span>Now</span><span>{formatUsd(call.currentPrice)}</span></div>
      <div className="row">
        <span>Return</span>
        <span className={(call.returnPct ?? 0) >= 0 ? "pos" : "neg"}>{formatPct(call.returnPct)}</span>
      </div>
      <div className="row"><span>Locked</span><span>{formatTime(call.entryAt)}</span></div>
      {call.note ? <p style={{ marginBottom: 0 }}>{call.note}</p> : null}
    </article>
  );
}
