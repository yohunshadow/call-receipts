import { NextResponse } from "next/server";
import { DEMO_GROUPS, isDemoId } from "@/lib/demo";
import { allCalls } from "@/lib/performance";
import { visibleGroup } from "@/lib/groups";
import { currentWallet } from "@/lib/session";
import { readOnlyDb } from "@/lib/store";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const demo = new URL(req.url).searchParams.get("demo") === "1" || isDemoId(id);
  const db = await readOnlyDb();
  const group = isDemoId(id)
    ? DEMO_GROUPS.find((g) => g.id === id)
    : db.groups[id];
  if (!group) {
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  }
  const wallet = await currentWallet();
  const { views } = await allCalls(demo || isDemoId(id));
  const calls = views.filter((c) => c.groupId === id);
  return NextResponse.json({
    group: isDemoId(id) ? group : visibleGroup(group, wallet),
    calls,
    demo: isDemoId(id),
  });
}
