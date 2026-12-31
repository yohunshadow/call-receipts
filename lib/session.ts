import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { withDb } from "./store";

export const SESSION_COOKIE = "cr_session";
const WEEK = 60 * 60 * 24 * 7;

function secret() {
  const value = process.env.SESSION_SECRET?.trim();
  if (value) return value;
  if (process.env.NODE_ENV === "production") return null;
  return "dev-call-receipts-session-secret";
}

export function sessionSecretReady() {
  return Boolean(secret());
}

function sign(value: string) {
  const key = secret();
  if (!key) return "";
  return createHmac("sha256", key).update(value).digest("hex");
}

export function encodeSession(id: string) {
  return `${id}.${sign(id)}`;
}

export function decodeSession(raw: string | undefined | null) {
  if (!raw) return null;
  const [id, mac] = raw.split(".");
  if (!id || !mac) return null;
  const expected = sign(id);
  if (!expected) return null;
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return id;
}

export async function createSession(wallet: string) {
  if (!sessionSecretReady()) {
    throw new Error("SESSION_SECRET is required in production.");
  }
  const id = randomBytes(32).toString("hex");
  await withDb((db) => {
    db.sessions[id] = { wallet, expiresAt: Date.now() + WEEK * 1000 };
  });
  return id;
}

export async function destroySession(id: string) {
  await withDb((db) => {
    delete db.sessions[id];
  });
}

export async function walletFromSessionId(id: string | null) {
  if (!id) return null;
  const now = Date.now();
  return withDb((db) => {
    const row = db.sessions[id];
    if (!row) return null;
    if (row.expiresAt < now) {
      delete db.sessions[id];
      return null;
    }
    return row.wallet;
  });
}

export async function currentWallet() {
  const jar = await cookies();
  const id = decodeSession(jar.get(SESSION_COOKIE)?.value);
  return walletFromSessionId(id);
}

export function sessionCookie(id: string) {
  return {
    name: SESSION_COOKIE,
    value: encodeSession(id),
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: WEEK,
  };
}
