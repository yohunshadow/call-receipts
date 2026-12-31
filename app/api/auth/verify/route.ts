import { NextResponse } from "next/server";
import { isWallet, verifySignature } from "@/lib/solana";
import { createSession, sessionCookie } from "@/lib/session";
import { withDb } from "@/lib/store";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    wallet?: string;
    signature?: string;
    message?: string;
  };
  const wallet = body.wallet || "";
  const signature = body.signature || "";
  const message = body.message || "";
  if (!isWallet(wallet) || !signature || !message) {
    return NextResponse.json({ error: "Wallet, signature, and message are required." }, { status: 400 });
  }

  const ok = await withDb((db) => {
    const row = db.nonces[wallet];
    if (!row || row.expiresAt < Date.now() || row.message !== message) return false;
    if (!verifySignature(wallet, message, signature)) return false;
    delete db.nonces[wallet];
    if (!db.users[wallet]) {
      db.users[wallet] = {
        wallet,
        name: `${wallet.slice(0, 4)}…${wallet.slice(-4)}`,
        createdAt: new Date().toISOString(),
      };
    }
    return true;
  });

  if (!ok) {
    return NextResponse.json({ error: "That signature could not be verified." }, { status: 401 });
  }

  let id: string;
  try {
    id = await createSession(wallet);
  } catch {
    return NextResponse.json({ error: "Sign-in is unavailable until SESSION_SECRET is set." }, { status: 503 });
  }
  const res = NextResponse.json({ ok: true, wallet });
  const cookie = sessionCookie(id);
  res.cookies.set(cookie);
  return res;
}
