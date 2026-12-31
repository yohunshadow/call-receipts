"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ReceiptCard } from "@/components/ReceiptCard";
import { formatPct } from "@/lib/format";
import type { CallView, Group } from "@/lib/types";

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const [group, setGroup] = useState<Group | null>(null);
  const [calls, setCalls] = useState<CallView[]>([]);
  const [copied, setCopied] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetch(`/api/groups/${id}?demo=1`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error("missing");
        setGroup(data.group);
        setCalls(data.calls ?? []);
      })
      .catch(() => setMissing(true));
  }, [id]);

  if (missing) {
    return (
      <main className="page">
        <h1 className="section-title">Group not found</h1>
      </main>
    );
  }
  if (!group) {
    return (
      <main className="page">
        <div className="skeleton" style={{ height: 220 }} />
      </main>
    );
  }

  const scored = calls.filter((c) => c.returnPct != null);
  const avg = scored.length ? scored.reduce((sum, c) => sum + (c.returnPct ?? 0), 0) / scored.length : 0;
  const top = [...calls].sort((a, b) => (b.returnPct ?? -999) - (a.returnPct ?? -999))[0];
  const invite = group.inviteCode ? `/join/${group.inviteCode}` : "";

  async function copyInvite() {
    if (!invite) return;
    await navigator.clipboard.writeText(`${window.location.origin}${invite}`);
    setCopied(true);
  }

  return (
    <main className="page">
      {group.id.startsWith("demo_") ? <p className="banner">Sample group. Live prices, fictional callers.</p> : null}
      <p className="mono">Group desk</p>
      <h1 className="section-title">{group.name}</h1>
      <div className="stat-row">
        <div className="stat"><span className="mono">Members</span><b>{group.members.length}</b></div>
        <div className="stat"><span className="mono">Top caller</span><b>{top?.callerName ?? "—"}</b></div>
        <div className="stat"><span className="mono">Avg return</span><b className={avg >= 0 ? "pos" : "neg"}>{formatPct(avg)}</b></div>
      </div>
      <div className="invite-row">
        {invite ? (
          <>
            <Link href={invite}>{invite}</Link>
            <button className="btn ghost" type="button" onClick={copyInvite}>{copied ? "Copied" : "Copy invite"}</button>
          </>
        ) : null}
        <Link className="btn mint" href={`/leaderboard?groupId=${id}&demo=1`}>Weekly board</Link>
      </div>
      <div className="grid-3" style={{ marginTop: 24 }}>
        {calls.map((call) => (
          <ReceiptCard key={call.id} call={call} />
        ))}
      </div>
    </main>
  );
}
