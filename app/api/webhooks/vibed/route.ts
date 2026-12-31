import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { withDb } from "@/lib/store";

export async function POST(req: Request) {
  const secret = process.env.VIBED_WEBHOOK_SECRET;
  const raw = await req.text();
  const signature = req.headers.get("x-vibed-signature") || "";

  if (!secret) {
    return NextResponse.json({ error: "Webhook secret is not configured." }, { status: 503 });
  }

  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: { id?: string; type?: string; data?: Record<string, unknown> };
  try {
    event = JSON.parse(raw) as typeof event;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (!event.id) {
    return NextResponse.json({ error: "Missing event id." }, { status: 400 });
  }

  const duplicate = await withDb((db) => {
    if (db.webhookIds[event.id!]) return true;
    db.webhookIds[event.id!] = Date.now();
    const clientRef =
      (event.data?.client_ref as string) ||
      ((event.data?.payment as { client_ref?: string } | undefined)?.client_ref ?? "");
    const cardId =
      (event.data?.card_id as string) ||
      ((event.data?.payment as { card_id?: string } | undefined)?.card_id ?? "");
    if (clientRef && db.pockets[clientRef]) {
      if (cardId) db.pockets[clientRef].cardId = cardId;
      if (event.type?.startsWith("payment.")) {
        db.pockets[clientRef].paymentStatus = event.type.replace("payment.", "");
      }
    }
    return false;
  });

  return NextResponse.json({ ok: true, duplicate });
}
