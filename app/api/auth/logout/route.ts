import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  decodeSession,
  destroySession,
} from "@/lib/session";

export async function POST() {
  const jar = await cookies();
  const id = decodeSession(jar.get(SESSION_COOKIE)?.value);
  if (id) await destroySession(id);
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ name: SESSION_COOKIE, value: "", path: "/", maxAge: 0 });
  return res;
}
