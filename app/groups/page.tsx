"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatPct } from "@/lib/format";
import type { CallView, CallerStats, Group } from "@/lib/types";

type GroupCard = Group & {
  topCaller?: string;
  avgReturn?: number;
};

export default function GroupsPage() {
  const [groups, setGroups] = useState<GroupCard[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  async function load() {
    const [g, c, b] = await Promise.all([
      fetch("/api/groups?demo=1").then((r) => r.json()),
      fetch("/api/calls?demo=1").then((r) => r.json()),
      fetch("/api/leaderboard?demo=1").then((r) => r.json()),
    ]);
    const calls = (c.calls ?? []) as CallView[];
    const rows = (b.rows ?? []) as CallerStats[];
    setGroups(
      ((g.groups ?? []) as Group[]).map((group) => {
        const mine = calls.filter((call) => call.groupId === group.id);
        const scored = mine.filter((call) => call.returnPct != null);
        const avg = scored.length
          ? scored.reduce((sum, call) => sum + (call.returnPct ?? 0), 0) / scored.length
          : 0;
        const top = rows.find((row) => mine.some((call) => call.wallet === row.wallet));
        return { ...group, topCaller: top?.name, avgReturn: avg };
      }),
    );
  }

  useEffect(() => {
    load();
  }, []);

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create the group.");
      return;
    }
    setName("");
    load();
  }

  async function joinGroup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/groups/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not join.");
      return;
    }
    window.location.href = `/groups/${data.group.id}${data.demo ? "?demo=1" : ""}`;
  }

  async function copyInvite(invite: string) {
    const url = `${window.location.origin}/join/${invite}`;
    await navigator.clipboard.writeText(url);
    setCopied(invite);
  }

  return (
    <main className="page">
      <p className="mono">Desks</p>
      <h1 className="section-title">Groups</h1>
      <p className="lede">Create a desk, or join one with an invite code. Sample groups are labeled and stay separate from real ones.</p>
      <div className="grid-2" style={{ marginTop: 24 }}>
        <form className="card-plain stack" onSubmit={createGroup}>
          <div className="field">
            <label htmlFor="name">New group</label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Frost Desk" />
          </div>
          <button className="btn mint" type="submit">Create group</button>
        </form>
        <form className="card-plain stack" onSubmit={joinGroup}>
          <div className="field">
            <label htmlFor="code">Invite code</label>
            <input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="FROST1" />
          </div>
          <button className="btn" type="submit">Join group</button>
        </form>
      </div>
      {error ? <p className="error">{error}</p> : null}
      <div className="group-grid">
        {groups.map((g) => (
          <article className="group-card" key={g.id}>
            <div className="mono">{g.id.startsWith("demo_") ? "Sample group" : "Live group"}</div>
            <h3>
              <Link href={`/groups/${g.id}${g.id.startsWith("demo_") ? "?demo=1" : ""}`}>{g.name}</Link>
            </h3>
            <div className="row"><span>Members</span><span>{g.members.length}</span></div>
            <div className="row"><span>Top caller</span><span>{g.topCaller ?? "—"}</span></div>
            <div className="row"><span>Avg return</span><span className={(g.avgReturn ?? 0) >= 0 ? "pos" : "neg"}>{formatPct(g.avgReturn)}</span></div>
            {g.inviteCode ? (
              <div className="invite-row" style={{ marginTop: 12 }}>
                <span className="mono">{g.inviteCode}</span>
                <button className="btn ghost" type="button" onClick={() => copyInvite(g.inviteCode!)}>
                  {copied === g.inviteCode ? "Copied" : "Copy invite"}
                </button>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </main>
  );
}
