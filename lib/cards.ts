import { randomBytes } from "crypto";
import type { PocketRecord } from "./types";

const BASE = "https://vibed.cards/api/v1";

export type CardMode = "live" | "sandbox" | "mock";

export function cardsMode(): CardMode {
  const key = process.env.VIBED_API_KEY || "";
  if (!key) return "mock";
  if (key.startsWith("vbd_test_")) return "sandbox";
  return "live";
}

export function cardsConfigured() {
  return Boolean(process.env.VIBED_API_KEY);
}

type CardsError = Error & { status: number; code?: string; body?: unknown };

async function cardsFetch<T>(
  path: string,
  init?: RequestInit & { idempotency?: string },
): Promise<{ status: number; data: T }> {
  const key = process.env.VIBED_API_KEY;
  if (!key) throw new Error("Cards API key is missing");
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${key}`);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (init?.idempotency) headers.set("Idempotency-Key", init.idempotency);
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: { message: text } };
  }
  if (!res.ok && res.status !== 202) {
    const err = new Error(
      (data as { error?: { message?: string } })?.error?.message ||
        "Cards request failed",
    ) as CardsError;
    err.status = res.status;
    err.code = (data as { error?: { code?: string } })?.error?.code;
    err.body = data;
    throw err;
  }
  return { status: res.status, data: data as T };
}

export async function createOnlinePayment(wallet: string, amountUsd: number) {
  return cardsFetch<Record<string, unknown>>("/payments", {
    method: "POST",
    idempotency: `pocket-card-${wallet}-${amountUsd}-${Date.now()}`,
    body: JSON.stringify({
      type: "card",
      card_type: "online",
      amount_usd: amountUsd,
      client_ref: wallet,
      name: "Safe Pocket",
    }),
  });
}

export async function createTopupPayment(
  wallet: string,
  cardId: string,
  amountUsd: number,
) {
  return cardsFetch<Record<string, unknown>>("/payments", {
    method: "POST",
    idempotency: `pocket-topup-${wallet}-${cardId}-${amountUsd}-${Date.now()}`,
    body: JSON.stringify({
      type: "topup",
      card_id: cardId,
      amount_usd: amountUsd,
      client_ref: wallet,
    }),
  });
}

export async function getPayment(id: string) {
  return cardsFetch<Record<string, unknown>>(`/payments/${id}`);
}

export async function getCard(id: string, reveal = false) {
  const q = reveal ? "?reveal=true" : "";
  return cardsFetch<Record<string, unknown>>(`/cards/${id}${q}`);
}

export async function listCards(wallet: string) {
  return cardsFetch<{ data: Record<string, unknown>[] }>(
    `/cards?client_ref=${encodeURIComponent(wallet)}`,
  );
}

export async function cardTransactions(id: string) {
  return cardsFetch<{ data: Record<string, unknown>[]; stale?: boolean }>(
    `/cards/${id}/transactions`,
  );
}

export async function freezeCard(id: string, freeze: boolean) {
  return cardsFetch<Record<string, unknown>>(
    `/cards/${id}/${freeze ? "freeze" : "unfreeze"}`,
    {
      method: "POST",
      idempotency: `pocket-${freeze ? "freeze" : "unfreeze"}-${id}-${Date.now()}`,
      body: JSON.stringify({}),
    },
  );
}

export async function simulateSandboxPay(paymentId: string) {
  return cardsFetch<Record<string, unknown>>(
    `/sandbox/payments/${paymentId}/pay`,
    {
      method: "POST",
      idempotency: `sandbox-pay-${paymentId}`,
      body: JSON.stringify({}),
    },
  );
}

export async function simulateSandboxTx(
  cardId: string,
  amountUsd: number,
  merchant: string,
) {
  return cardsFetch<Record<string, unknown>>(
    `/sandbox/cards/${cardId}/transactions`,
    {
      method: "POST",
      idempotency: `sandbox-tx-${cardId}-${Date.now()}`,
      body: JSON.stringify({
        amount_usd: amountUsd,
        merchant,
        outcome: "approved",
      }),
    },
  );
}

type MockCard = {
  id: string;
  last4: string;
  number: string;
  cvv: string;
  expiry: string;
  billing_address: string;
  balance_usd: number;
  frozen: boolean;
  activation_pending: boolean;
  transactions: {
    id: string;
    description: string;
    amount_usd: number;
    status: string;
    decline_reason: string | null;
    date: string;
  }[];
};

type MockPayment = {
  id: string;
  status: string;
  card_id: string | null;
  amount_usd: number;
  purpose: string;
};

type MockBag = {
  cards: Record<string, MockCard>;
  payments: Record<string, MockPayment>;
  byWallet: Record<string, string>;
};

const g = globalThis as typeof globalThis & { __crMockCards?: MockBag };

function mockBag(): MockBag {
  if (!g.__crMockCards) {
    g.__crMockCards = { cards: {}, payments: {}, byWallet: {} };
  }
  return g.__crMockCards;
}

function mockId(prefix: string) {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

export function mockCreatePayment(
  wallet: string,
  amountUsd: number,
  purpose: "card" | "topup",
  cardId?: string,
) {
  const bag = mockBag();
  const id = mockId("pay");
  bag.payments[id] = {
    id,
    status: "waiting",
    card_id: cardId ?? null,
    amount_usd: amountUsd,
    purpose,
  };
  if (purpose === "card") bag.byWallet[wallet] = bag.byWallet[wallet] || "";
  return {
    id,
    object: "payment",
    status: "waiting",
    purpose,
    card_type: "online",
    card_id: cardId ?? null,
    amount_usd: amountUsd,
    price_usd: Number((amountUsd * 1.038 + 0.1 + (purpose === "card" ? 10.05 : 0)).toFixed(2)),
    fee_usd: 0,
    pay_amount: Number((amountUsd * 1.038 + 0.1 + (purpose === "card" ? 10.05 : 0)).toFixed(2)),
    pay_currency: "USDC",
    pay_network: "solana",
    pay_address: "MockPay111111111111111111111111111111111",
    checkout_url: null,
    livemode: false,
  };
}

export function mockPay(paymentId: string, wallet: string) {
  const bag = mockBag();
  const payment = bag.payments[paymentId];
  if (!payment) throw Object.assign(new Error("Payment not found"), { status: 404 });
  payment.status = "processing";
  let cardId = payment.card_id;
  if (payment.purpose === "card") {
    cardId = mockId("pp_mock");
    bag.cards[cardId] = {
      id: cardId,
      last4: "4242",
      number: "4242424242424242",
      cvv: "123",
      expiry: "12/29",
      billing_address: "1 Market Street, San Francisco, CA",
      balance_usd: payment.amount_usd,
      frozen: false,
      activation_pending: false,
      transactions: [
        {
          id: mockId("tx"),
          description: "Safe Pocket load",
          amount_usd: payment.amount_usd,
          status: "success",
          decline_reason: null,
          date: new Date().toISOString(),
        },
      ],
    };
    bag.byWallet[wallet] = cardId;
    payment.card_id = cardId;
  } else if (cardId && bag.cards[cardId]) {
    bag.cards[cardId].balance_usd += payment.amount_usd;
    bag.cards[cardId].transactions.unshift({
      id: mockId("tx"),
      description: "Safe Pocket load",
      amount_usd: payment.amount_usd,
      status: "success",
      decline_reason: null,
      date: new Date().toISOString(),
    });
  }
  payment.status = "completed";
  return { payment, card: cardId ? bag.cards[cardId] : null };
}

export function mockGetPayment(id: string) {
  return mockBag().payments[id] ?? null;
}

export function mockCardForWallet(wallet: string) {
  const id = mockBag().byWallet[wallet];
  return id ? mockBag().cards[id] ?? null : null;
}

export function mockGetCard(id: string) {
  return mockBag().cards[id] ?? null;
}

export function mockFreeze(id: string, frozen: boolean) {
  const card = mockBag().cards[id];
  if (!card) return null;
  card.frozen = frozen;
  return card;
}

export function mockSpend(id: string, amount: number, merchant: string) {
  const card = mockBag().cards[id];
  if (!card) return null;
  if (card.frozen) {
    card.transactions.unshift({
      id: mockId("tx"),
      description: merchant,
      amount_usd: -amount,
      status: "declined",
      decline_reason: "Card is frozen",
      date: new Date().toISOString(),
    });
    return card;
  }
  card.balance_usd = Math.max(0, card.balance_usd - amount);
  card.transactions.unshift({
    id: mockId("tx"),
    description: merchant,
    amount_usd: -amount,
    status: "success",
    decline_reason: null,
    date: new Date().toISOString(),
  });
  return card;
}

export function publicPocket(record: PocketRecord | null, extra: Record<string, unknown>) {
  return {
    mode: cardsMode(),
    labeledSandbox: cardsMode() !== "live",
    record,
    ...extra,
  };
}
