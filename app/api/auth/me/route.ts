import { NextResponse } from "next/server";
import { currentWallet } from "@/lib/session";
import { readOnlyDb } from "@/lib/store";
import { storageKind } from "@/lib/store";
import { cardsMode } from "@/lib/cards";

export async function GET() {
  const wallet = await currentWallet();
  const db = await readOnlyDb();
  return NextResponse.json({
    wallet,
    user: wallet ? db.users[wallet] ?? { wallet, name: wallet.slice(0, 6) } : null,
    storage: storageKind(),
    cardsMode: cardsMode(),
  });
}
