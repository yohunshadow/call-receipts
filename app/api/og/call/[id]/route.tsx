import { ImageResponse } from "next/og";
import { demoCall, isDemoId } from "@/lib/demo";
import { allCalls } from "@/lib/performance";
import { readOnlyDb } from "@/lib/store";
import { formatPct, formatUsd, shortWallet } from "@/lib/format";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = await readOnlyDb();
  const raw = isDemoId(id) ? demoCall(id) : db.calls[id];
  if (!raw) {
    return new Response("Call not found", { status: 404 });
  }
  const { views } = await allCalls(true);
  const call = views.find((c) => c.id === id)!;
  const download = new URL(req.url).searchParams.get("download") === "1";

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          background: "#F3F4F7",
          color: "#111215",
          fontFamily: "sans-serif",
          padding: "48px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
            border: "2px dashed #111215",
            padding: "40px 48px",
            background: "#fff",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, letterSpacing: 4 }}>
            <span>CALL RECEIPTS</span>
            <span>{call.demo ? "SAMPLE" : "SIGNED"}</span>
          </div>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, marginTop: 28, letterSpacing: -3 }}>
            {call.symbol}
          </div>
          <div style={{ display: "flex", fontSize: 28, marginTop: 8 }}>
            {call.callerName} · {shortWallet(call.wallet, 4)}
          </div>
          <div style={{ display: "flex", marginTop: 36, gap: 48, fontSize: 26 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ opacity: 0.55 }}>ENTRY</span>
              <span>{formatUsd(call.entryPrice)}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ opacity: 0.55 }}>NOW</span>
              <span>{formatUsd(call.currentPrice)}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ opacity: 0.55 }}>RETURN</span>
              <span style={{ color: (call.returnPct ?? 0) >= 0 ? "#0f8f68" : "#111215" }}>
                {formatPct(call.returnPct)}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", marginTop: 36, fontSize: 24, maxWidth: 980 }}>
            {call.note || "No note. The price and time still stand."}
          </div>
          <div style={{ display: "flex", marginTop: "auto", fontSize: 20, opacity: 0.6 }}>
            Locked {new Date(call.entryAt).toUTCString()} · permanent record
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );

  if (download) {
    image.headers.set("Content-Disposition", `attachment; filename="call-${id}.png"`);
  }
  return image;
}
