import { NextResponse } from "next/server";
import {
  cardTransactions,
  cardsMode,
  createOnlinePayment,
  createTopupPayment,
  getCard,
  getPayment,
  listCards,
  mockCardForWallet,
  mockCreatePayment,
  mockGetPayment,
} from "@/lib/cards";
import { currentWallet } from "@/lib/session";
import { readOnlyDb, withDb } from "@/lib/store";

async function snapshot(wallet: string) {
  const mode = cardsMode();
  const db = await readOnlyDb();
  const record = db.pockets[wallet] ?? null;

  if (mode === "mock") {
    const card = mockCardForWallet(wallet);
    const payment = record?.paymentId ? mockGetPayment(record.paymentId) : null;
    return {
      mode,
      labeledSandbox: true,
      record,
      payment,
      card: card
        ? {
            id: card.id,
            status: card.frozen ? "frozen" : "active",
            type: "online",
            last4: card.last4,
            balance_usd: card.balance_usd,
            frozen: card.frozen,
            activation_pending: card.activation_pending,
            livemode: false,
          }
        : null,
      transactions: card?.transactions ?? [],
    };
  }

  let payment = null;
  if (record?.paymentId) {
    try {
      payment = (await getPayment(record.paymentId)).data;
    } catch {
      payment = { id: record.paymentId, status: record.paymentStatus };
    }
  }

  let cardId = record?.cardId || (payment as { card_id?: string } | null)?.card_id || null;
  if (!cardId) {
    try {
      const listed = await listCards(wallet);
      cardId = (listed.data.data?.[0]?.id as string) || null;
    } catch {
      cardId = null;
    }
  }

  let card = null;
  let transactions: unknown[] = [];
  if (cardId) {
    try {
      card = (await getCard(cardId)).data;
    } catch (err) {
      card = { id: cardId, error: err instanceof Error ? err.message : "Card unavailable" };
    }
    try {
      transactions = (await cardTransactions(cardId)).data.data ?? [];
    } catch {
      transactions = [];
    }
    if (record && record.cardId !== cardId) {
      await withDb((db2) => {
        if (db2.pockets[wallet]) db2.pockets[wallet].cardId = cardId;
      });
    }
  }

  return { mode, labeledSandbox: mode !== "live", record, payment, card, transactions };
}

export async function GET() {
  const wallet = await currentWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Sign in with your wallet first." }, { status: 401 });
  }
  return NextResponse.json(await snapshot(wallet));
}

export async function POST(req: Request) {
  const wallet = await currentWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Sign in with your wallet first." }, { status: 401 });
  }
  const body = (await req.json()) as { amountUsd?: number; action?: string };
  const amountUsd = Number(body.amountUsd);
  if (!Number.isFinite(amountUsd) || amountUsd < 5) {
    return NextResponse.json({ error: "Set aside at least 5 USDC." }, { status: 400 });
  }

  const mode = cardsMode();
  const db = await readOnlyDb();
  const existing = db.pockets[wallet];

  try {
    if (mode === "mock") {
      const purpose = existing?.cardId || mockCardForWallet(wallet) ? "topup" : "card";
      const cardId = existing?.cardId || mockCardForWallet(wallet)?.id;
      const payment = mockCreatePayment(wallet, amountUsd, purpose, cardId);
      await withDb((store) => {
        store.pockets[wallet] = {
          wallet,
          cardId: cardId ?? null,
          paymentId: payment.id,
          paymentStatus: payment.status,
          checkoutUrl: null,
          payAddress: payment.pay_address,
          payAmount: payment.pay_amount,
          mode,
          createdAt: existing?.createdAt || new Date().toISOString(),
        };
      });
      return NextResponse.json({ payment, mode, labeledSandbox: true });
    }

    const cardId = existing?.cardId;
    const created = cardId
      ? await createTopupPayment(wallet, cardId, amountUsd)
      : await createOnlinePayment(wallet, amountUsd);
    const payment = created.data;
    await withDb((store) => {
      store.pockets[wallet] = {
        wallet,
        cardId: (payment.card_id as string) || cardId || null,
        paymentId: String(payment.id),
        paymentStatus: String(payment.status || "waiting"),
        checkoutUrl: (payment.checkout_url as string) || null,
        payAddress: (payment.pay_address as string) || null,
        payAmount: Number(payment.pay_amount) || null,
        mode,
        createdAt: existing?.createdAt || new Date().toISOString(),
      };
    });
    return NextResponse.json(
      { payment, mode, labeledSandbox: mode !== "live", processing: created.status === 202 },
      { status: created.status === 202 ? 202 : 200 },
    );
  } catch (err) {
    const status = (err as { status?: number }).status || 502;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not start the payment." },
      { status },
    );
  }
}
