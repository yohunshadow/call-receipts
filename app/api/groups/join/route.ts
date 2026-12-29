import { NextResponse } from "next/server";
import { DEMO_GROUPS } from "@/lib/demo";
import { currentWallet } from "@/lib/session";
import { withDb } from "@/lib/store";

export async function POST(req: Request) {
  const body = (await req.json()) as { code?: string };
  const code = (body.code || "").trim().toUpperCase();
  const demo = DEMO_GROUPS.find((g) => g.inviteCode === code);
  if (demo) {
    return NextResponse.json({
      group: demo,
      demo: true,
      message: "This is a sample group. Sign in to create a real one.",
    });
  }
  const wallet = await currentWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Sign in with your wallet first." }, { status: 401 });
  }
  const group = await withDb((db) => {
    const found = Object.values(db.groups).find((g) => g.inviteCode === code);
    if (!found) return null;
    if (!found.members.includes(wallet)) found.members.push(wallet);
    return found;
  });
  if (!group) {
    return NextResponse.json({ error: "No group uses that invite code." }, { status: 404 });
  }
  return NextResponse.json({ group, demo: false });
}
