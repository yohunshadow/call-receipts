import { NextResponse } from "next/server";
import { callMessage } from "@/lib/messages";
import { allCalls } from "@/lib/performance";
import { currentWallet } from "@/lib/session";
import { isWallet, verifySignature } from "@/lib/solana";
import { withDb } from "@/lib/store";
import { getToken } from "@/lib/terminal";
import { newId } from "@/lib/ids";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const demo = url.searchParams.get("demo") === "1";
  const mint = url.searchParams.get("mint");
  const groupId = url.searchParams.get("groupId");
  const wallet = url.searchParams.get("wallet");
  const { views } = await allCalls(demo);
  const calls = views.filter((c) => {
    if (mint && c.mint !== mint) return false;
    if (groupId && c.groupId !== groupId) return false;
    if (wallet && c.wallet !== wallet) return false;
    return true;
  });
  return NextResponse.json({ calls });
}

export async function POST(req: Request) {
  const session = await currentWallet();
  if (!session) {
    return NextResponse.json({ error: "Sign in with your wallet first." }, { status: 401 });
  }
  const body = (await req.json()) as {
    mint?: string;
    note?: string;
    groupId?: string | null;
    message?: string;
    signature?: string;
    postedAt?: string;
  };
  const mint = (body.mint || "").trim();
  const note = (body.note || "").trim().slice(0, 140);
  const message = body.message || "";
  const signature = body.signature || "";
  const postedAt = body.postedAt || "";
  if (!isWallet(mint) || !message || !signature || !postedAt) {
    return NextResponse.json({ error: "Token, signed message, and time are required." }, { status: 400 });
  }
  const expected = callMessage({ wallet: session, mint, note, postedAt });
  if (expected !== message) {
    return NextResponse.json({ error: "The signed message does not match this call." }, { status: 400 });
  }
  if (!verifySignature(session, message, signature)) {
    return NextResponse.json({ error: "The wallet signature could not be verified." }, { status: 401 });
  }
  const postedMs = Date.parse(postedAt);
  if (!Number.isFinite(postedMs) || Math.abs(Date.now() - postedMs) > 5 * 60 * 1000) {
    return NextResponse.json({ error: "That signed call is too old. Sign a new one." }, { status: 400 });
  }

  let token;
  try {
    token = await getToken(mint);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not lock a live price." },
      { status: 502 },
    );
  }
  if (token?.price == null) {
    return NextResponse.json({ error: "No live price is available for that token." }, { status: 502 });
  }

  const call = await withDb((db) => {
    const replay = Object.values(db.calls).some((row) => row.signature === signature);
    if (replay) return "replay" as const;
    if (body.groupId) {
      const group = db.groups[body.groupId];
      if (!group || !group.members.includes(session)) {
        return null;
      }
    }
    const created = {
      id: newId("call"),
      wallet: session,
      groupId: body.groupId || null,
      mint,
      symbol: token.symbol || "TOKEN",
      name: token.name || token.symbol || "Token",
      note,
      entryPrice: token.price,
      entryAt: new Date().toISOString(),
      signature,
      message,
    };
    db.calls[created.id] = created;
    return created;
  });

  if (call === "replay") {
    return NextResponse.json({ error: "That signed call was already posted." }, { status: 409 });
  }
  if (!call) {
    return NextResponse.json({ error: "Join that group before posting a call to it." }, { status: 403 });
  }
  return NextResponse.json({ call });
}
