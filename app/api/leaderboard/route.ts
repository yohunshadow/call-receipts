import { NextResponse } from "next/server";
import { leaderboard } from "@/lib/performance";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const demo = url.searchParams.get("demo") === "1";
  const groupId = url.searchParams.get("groupId");
  const weekly = url.searchParams.get("weekly") !== "0";
  let rows: Awaited<ReturnType<typeof leaderboard>> = [];
  try {
    rows = await leaderboard({ groupId, includeDemo: demo, weekly });
  } catch {
    rows = [];
  }
  return NextResponse.json({ rows, weekly, groupId, demo });
}
