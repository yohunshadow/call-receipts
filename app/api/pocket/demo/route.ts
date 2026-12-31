import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    mode: "mock",
    labeledSandbox: true,
    demo: true,
    card: {
      id: "pp_demo_pocket",
      status: "active",
      type: "online",
      last4: "4242",
      balance_usd: 42.5,
      frozen: false,
      activation_pending: false,
      livemode: false,
    },
    payment: null,
    transactions: [
      {
        id: "demo_tx_1",
        description: "Safe Pocket load",
        amount_usd: 50,
        status: "success",
        date: "2026-12-28T12:00:00.000Z",
      },
      {
        id: "demo_tx_2",
        description: "SANDBOX SHOP",
        amount_usd: -7.5,
        status: "success",
        date: "2026-12-29T09:14:00.000Z",
      },
    ],
    record: null,
  });
}
