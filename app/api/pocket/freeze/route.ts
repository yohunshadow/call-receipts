import { NextResponse } from "next/server";
import { cardsMode, freezeCard, mockCardForWallet, mockFreeze } from "@/lib/cards";
import { currentWallet } from "@/lib/session";
import { readOnlyDb } from "@/lib/store";

export async function POST(req: Request) {
  const wallet = await currentWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Sign in with your wallet first." }, { status: 401 });
  }
  const body = (await req.json()) as { frozen?: boolean };
  const frozen = Boolean(body.frozen);
  const db = await readOnlyDb();
  const record = db.pockets[wallet];
  const mode = cardsMode();

  try {
    if (mode === "mock") {
      const card = mockCardForWallet(wallet);
      if (!card) return NextResponse.json({ error: "No virtual card yet." }, { status: 404 });
      mockFreeze(card.id, frozen);
      return NextResponse.json({ frozen, mode });
    }
    if (!record?.cardId) {
      return NextResponse.json({ error: "No virtual card yet." }, { status: 404 });
    }
    const result = await freezeCard(record.cardId, frozen);
    return NextResponse.json({ frozen, mode, card: result.data });
  } catch (err) {
    const status = (err as { status?: number }).status || 502;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update the virtual card." },
      { status },
    );
  }
}
