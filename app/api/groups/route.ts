import { NextResponse } from "next/server";
import { DEMO_GROUPS } from "@/lib/demo";
import { inviteCode, newId } from "@/lib/ids";
import { currentWallet } from "@/lib/session";
import { visibleGroup } from "@/lib/groups";
import { readOnlyDb, withDb } from "@/lib/store";

export async function GET(req: Request) {
  const demo = new URL(req.url).searchParams.get("demo") === "1";
  const db = await readOnlyDb();
  const wallet = await currentWallet();
  const live = Object.values(db.groups)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .map((group) => visibleGroup(group, wallet));
  return NextResponse.json({
    groups: demo ? [...DEMO_GROUPS, ...live] : live,
    demoGroups: DEMO_GROUPS,
  });
}

export async function POST(req: Request) {
  const wallet = await currentWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Sign in with your wallet first." }, { status: 401 });
  }
  const body = (await req.json()) as { name?: string };
  const name = (body.name || "").trim();
  if (name.length < 2 || name.length > 40) {
    return NextResponse.json({ error: "Give the group a name between 2 and 40 characters." }, { status: 400 });
  }
  const group = await withDb((db) => {
    const created = {
      id: newId("grp"),
      name,
      inviteCode: inviteCode(),
      owner: wallet,
      members: [wallet],
      createdAt: new Date().toISOString(),
    };
    db.groups[created.id] = created;
    return created;
  });
  return NextResponse.json({ group });
}
