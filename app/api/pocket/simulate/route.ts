import { NextResponse } from "next/server";
import {
  cardsMode,
  mockPay,
  mockSpend,
  simulateSandboxPay,
  simulateSandboxTx,
} from "@/lib/cards";
import { currentWallet } from "@/lib/session";
import { readOnlyDb, withDb } from "@/lib/store";

export async function POST(req: Request) {
  const wallet = await currentWallet();
  if (!wallet) {
    return NextResponse.json({ error: "Sign in with your wallet first." }, { status: 401 });
  }
  const mode = cardsMode();
  if (mode === "live") {
    return NextResponse.json({ error: "Simulation is only available in sandbox or mock mode." }, { status: 400 });
  }
  const body = (await req.json()) as { kind?: string; amountUsd?: number };
  const db = await readOnlyDb();
  const record = db.pockets[wallet];
  if (!record?.paymentId && body.kind !== "spend") {
    return NextResponse.json({ error: "Start a payment first." }, { status: 400 });
  }

  try {
    if (body.kind === "spend") {
      if (!record?.cardId) {
        return NextResponse.json({ error: "No virtual card yet." }, { status: 400 });
      }
      if (mode === "mock") {
        mockSpend(record.cardId, body.amountUsd || 12.5, "SANDBOX SHOP");
      } else {
        await simulateSandboxTx(record.cardId, body.amountUsd || 12.5, "SANDBOX SHOP");
      }
      return NextResponse.json({ ok: true, mode });
    }

    if (mode === "mock") {
      const result = mockPay(record!.paymentId!, wallet);
      await withDb((store) => {
        if (store.pockets[wallet]) {
          store.pockets[wallet].paymentStatus = "completed";
          store.pockets[wallet].cardId = result.card?.id ?? store.pockets[wallet].cardId;
        }
      });
      return NextResponse.json({ ok: true, mode, payment: result.payment });
    }

    const paid = await simulateSandboxPay(record!.paymentId!);
    await withDb((store) => {
      if (store.pockets[wallet]) {
        store.pockets[wallet].paymentStatus = String(paid.data.status || "processing");
        if (paid.data.card_id) store.pockets[wallet].cardId = String(paid.data.card_id);
      }
    });
    return NextResponse.json({ ok: true, mode, payment: paid.data, processing: paid.status === 202 });
  } catch (err) {
    const status = (err as { status?: number }).status || 502;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sandbox simulation failed." },
      { status },
    );
  }
}
