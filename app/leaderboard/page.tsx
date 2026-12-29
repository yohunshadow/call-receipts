import Link from "next/link";
import { DEMO_GROUPS } from "@/lib/demo";
import { formatPct } from "@/lib/format";
import { leaderboard } from "@/lib/performance";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ groupId?: string; demo?: string }>;
}) {
  const params = await searchParams;
  const groupId = params.groupId || null;
  const rows = await leaderboard({ groupId, includeDemo: true, weekly: true });
  const group = DEMO_GROUPS.find((g) => g.id === groupId);

  return (
    <main className="page">
      <h1 className="section-title">Weekly board</h1>
      <p className="lede">
        {group ? `${group.name} this week.` : "Every caller this week."} Ranked by average return on locked calls.
      </p>
      <div className="stat-row">
        <div className="stat"><span className="mono">Leader</span><b>{rows[0]?.name ?? "—"}</b></div>
        <div className="stat"><span className="mono">Avg return</span><b className={(rows[0]?.avgReturn ?? 0) >= 0 ? "pos" : "neg"}>{formatPct(rows[0]?.avgReturn)}</b></div>
        <div className="stat"><span className="mono">Callers</span><b>{rows.length}</b></div>
      </div>
      <p>
        <Link href="/leaderboard?demo=1">Overall</Link>
        {" · "}
        {DEMO_GROUPS.map((g) => (
          <Link key={g.id} href={`/leaderboard?groupId=${g.id}&demo=1`} style={{ marginRight: 12 }}>
            {g.name}
          </Link>
        ))}
      </p>
      <table className="table">
        <thead>
          <tr><th>Caller</th><th>Win rate</th><th>Avg return</th><th>Calls</th></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.wallet}>
              <td>
                <Link href={`/callers/${row.wallet}?demo=1`}>{row.name}</Link>
                {row.demo ? <span className="muted"> sample</span> : null}
              </td>
              <td>{row.winRate.toFixed(0)}%</td>
              <td className={row.avgReturn >= 0 ? "pos" : "neg"}>{formatPct(row.avgReturn)}</td>
              <td>{row.calls}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
