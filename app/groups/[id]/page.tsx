import Link from "next/link";
import { ReceiptCard } from "@/components/ReceiptCard";
import { DEMO_GROUPS, isDemoId } from "@/lib/demo";
import { allCalls } from "@/lib/performance";
import { readOnlyDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function GroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = await readOnlyDb();
  const group = isDemoId(id) ? DEMO_GROUPS.find((g) => g.id === id) : db.groups[id];
  if (!group) {
    return (
      <main className="page">
        <h1 className="section-title">Group not found</h1>
      </main>
    );
  }
  const { views } = await allCalls(true);
  const calls = views.filter((c) => c.groupId === id);
  const invite = `/join/${group.inviteCode}`;

  return (
    <main className="page">
      {isDemoId(id) ? <p className="banner">Sample group. Live prices, fictional callers.</p> : null}
      <h1 className="section-title">{group.name}</h1>
      <p className="lede">
        Invite link: <Link href={invite}>{invite}</Link>
      </p>
      <p>
        <Link className="btn mint" href={`/leaderboard?groupId=${id}&demo=1`}>Weekly board</Link>
      </p>
      <div className="grid-3" style={{ marginTop: 24 }}>
        {calls.map((call) => (
          <ReceiptCard key={call.id} call={call} />
        ))}
      </div>
    </main>
  );
}
