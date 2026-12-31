import { NextResponse } from "next/server";
import { cardsMode, getCard, mockCardForWallet } from "@/lib/cards";
import { currentWallet } from "@/lib/session";
import { readOnlyDb } from "@/lib/store";

export async function POST() {
  const wallet = await currentWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Sign in with your wallet first." }, { status: 401 });
  }
  const db = await readOnlyDb();
  const record = db.pockets[wallet];
  const mode = cardsMode();

  if (mode === "mock") {
    const card = mockCardForWallet(wallet);
    if (!card) return NextResponse.json({ error: "No virtual card yet." }, { status: 404 });
    return NextResponse.json({
      number: card.number,
      cvv: card.cvv,
      expiry: card.expiry,
      billing_address: card.billing_address,
      last4: card.last4,
    });
  }

  const cardId = record?.cardId;
  if (!cardId) return NextResponse.json({ error: "No virtual card yet." }, { status: 404 });
  try {
    const card = (await getCard(cardId, true)).data;
    if (card.client_ref && card.client_ref !== wallet) {
      return NextResponse.json({ error: "This virtual card belongs to another wallet." }, { status: 403 });
    }
    return NextResponse.json({
      number: card.number ?? null,
      cvv: card.cvv ?? null,
      expiry: card.expiry ?? null,
      billing_address: card.billing_address ?? null,
      details_url: card.details_url ?? null,
      last4: card.last4 ?? null,
      activation_pending: card.activation_pending ?? false,
    });
  } catch (err) {
    const status = (err as { status?: number }).status || 502;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not reveal card details." },
      { status },
    );
  }
}
