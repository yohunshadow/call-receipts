import { NextResponse } from "next/server";
import { nonceValue } from "@/lib/ids";
import { signInMessage } from "@/lib/messages";
import { isWallet } from "@/lib/solana";
import { withDb } from "@/lib/store";

export async function GET(req: Request) {
  const wallet = new URL(req.url).searchParams.get("wallet") || "";
  if (!isWallet(wallet)) {
    return NextResponse.json({ error: "Connect a valid Solana wallet." }, { status: 400 });
  }
  const nonce = nonceValue();
  const issuedAt = new Date().toISOString();
  const message = signInMessage(wallet, nonce, issuedAt);
  await withDb((db) => {
    db.nonces[wallet] = { nonce, message, expiresAt: Date.now() + 10 * 60 * 1000 };
  });
  return NextResponse.json({ nonce, message, issuedAt });
}
