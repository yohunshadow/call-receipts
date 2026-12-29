import { NextResponse } from "next/server";
import { callerProfile } from "@/lib/performance";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ wallet: string }> },
) {
  const { wallet } = await params;
  const demo = new URL(req.url).searchParams.get("demo") !== "0";
  const profile = await callerProfile(wallet, demo);
  if (!profile) {
    return NextResponse.json({ error: "Caller not found." }, { status: 404 });
  }
  return NextResponse.json({ profile });
}
