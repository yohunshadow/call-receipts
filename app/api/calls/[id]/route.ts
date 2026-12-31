import { NextResponse } from "next/server";
import { demoCall, isDemoId } from "@/lib/demo";
import { allCalls } from "@/lib/performance";
import { readOnlyDb } from "@/lib/store";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const demo = isDemoId(id);
  const db = await readOnlyDb();
  const raw = demo ? demoCall(id) : db.calls[id];
  if (!raw) {
    return NextResponse.json({ error: "Call not found." }, { status: 404 });
  }
  const { views } = await allCalls(true);
  const call = views.find((c) => c.id === id);
  return NextResponse.json({ call, demo });
}

export async function PATCH() {
  return NextResponse.json(
    { error: "Calls are permanent. There is no edit endpoint." },
    { status: 405 },
  );
}

export async function DELETE() {
  return NextResponse.json(
    { error: "Calls are permanent. There is no delete endpoint." },
    { status: 405 },
  );
}
