import { ImageResponse } from "next/og";
import { callerProfile } from "@/lib/performance";
import { formatPct, shortWallet } from "@/lib/format";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ wallet: string }> },
) {
  const { wallet } = await params;
  const profile = await callerProfile(wallet, true);
  if (!profile) return new Response("Caller not found", { status: 404 });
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
          padding: "48px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
            background: "#fff",
            border: "2px dashed #111215",
            padding: "44px 52px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, letterSpacing: 4 }}>
            <span>CALLER RECEIPT</span>
            <span>{profile.demo ? "SAMPLE" : "LIVE"}</span>
          </div>
          <div style={{ display: "flex", fontSize: 72, fontWeight: 800, marginTop: 24, letterSpacing: -2 }}>
            {profile.name}
          </div>
          <div style={{ display: "flex", fontSize: 26, marginTop: 8 }}>{shortWallet(profile.wallet, 6)}</div>
          <div style={{ display: "flex", gap: 56, marginTop: 48, fontSize: 28 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ opacity: 0.55 }}>WIN RATE</span>
              <span>{profile.winRate.toFixed(0)}%</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ opacity: 0.55 }}>AVG RETURN</span>
              <span>{formatPct(profile.avgReturn)}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ opacity: 0.55 }}>CALLS</span>
              <span>{profile.calls}</span>
            </div>
          </div>
          <div style={{ display: "flex", marginTop: "auto", fontSize: 20, opacity: 0.6 }}>
            Every call stays on the record. Prices from Vibed Terminal.
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
  if (download) {
    image.headers.set("Content-Disposition", `attachment; filename="caller-${wallet.slice(0, 8)}.png"`);
  }
  return image;
}
