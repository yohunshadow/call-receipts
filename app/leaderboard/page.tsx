"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { formatPct } from "@/lib/format";
import type { CallerStats } from "@/lib/types";

const GROUPS = [
  { id: "", name: "Overall" },
  { id: "demo_frost", name: "Frost Desk" },
  { id: "demo_tape", name: "Night Tape" },
];

function Board() {
  const params = useSearchParams();
  const groupId = params.get("groupId") || "";
  const [rows, setRows] = useState<CallerStats[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const q = groupId ? `&groupId=${groupId}` : "";
    fetch(`/api/leaderboard?demo=1${q}`)
      .then((r) => r.json())
      .then((d) => setRows(d.rows ?? []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [groupId]);

  const top = rows.slice(0, 3);
  const group = GROUPS.find((g) => g.id === groupId);

  return (
    <main className="page">
      <p className="mono">Weekly ranking</p>
      <h1 className="section-title">Weekly board</h1>
      <p className="lede">
        {group?.id ? `${group.name} this week.` : "Every caller this week."} Ranked by average return on locked calls.
      </p>
      <div className="tabs">
        {GROUPS.map((g) => (
          <Link
            key={g.name}
            href={g.id ? `/leaderboard?groupId=${g.id}&demo=1` : "/leaderboard?demo=1"}
            aria-current={groupId === g.id ? "page" : undefined}
          >
            {g.name}
          </Link>
        ))}
      </div>
      {loading ? <div className="skeleton" style={{ height: 160 }} /> : null}
      <div className="podium">
        {top.map((row, i) => (
          <Link className="card-plain" key={row.wallet} href={`/callers/${row.wallet}?demo=1`}>
            <div className="rank">0{i + 1}</div>
            <div className="caller-cell">
              <span className="avatar-fallback">{row.name.slice(0, 1)}</span>
              <strong>{row.name}</strong>
            </div>
            <p className={row.history.some((c) => c.returnPct != null) ? (row.avgReturn >= 0 ? "pos" : "neg") : "muted"}>
              {row.history.some((c) => c.returnPct != null) ? formatPct(row.avgReturn) : "—"}
            </p>
          </Link>
        ))}
      </div>
      <table className="table">
        <thead>
          <tr><th>Rank</th><th>Caller</th><th>Win rate</th><th>Avg return</th><th>Calls</th></tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.wallet}>
              <td>{i + 1}</td>
              <td>
                <Link className="caller-cell" href={`/callers/${row.wallet}?demo=1`}>
                  <span className="avatar-fallback">{row.name.slice(0, 1)}</span>
                  {row.name}
                  {row.demo ? <span className="muted"> sample</span> : null}
                </Link>
              </td>
              <td>{row.winRate.toFixed(0)}%</td>
              <td className={row.history.some((c) => c.returnPct != null) ? (row.avgReturn >= 0 ? "pos" : "neg") : "muted"}>
                {row.history.some((c) => c.returnPct != null) ? formatPct(row.avgReturn) : "—"}
              </td>
              <td>{row.calls}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

export default function LeaderboardPage() {
  return (
    <Suspense fallback={<main className="page"><div className="skeleton" style={{ height: 220 }} /></main>}>
      <Board />
    </Suspense>
  );
}
