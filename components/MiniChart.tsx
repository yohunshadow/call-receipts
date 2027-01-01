"use client";

import { useEffect, useState } from "react";
import type { Candle } from "@/lib/types";

export function MiniChart({ mint, entry, demo = false }: { mint: string; entry?: number; demo?: boolean }) {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [source, setSource] = useState("");

  useEffect(() => {
    fetch(`/api/terminal?path=${encodeURIComponent(`/tokens/${mint}/candles?tf=1h`)}${demo ? "&demo=1" : ""}`)
      .then((r) => r.json())
      .then((data) => {
        setCandles(data.candles ?? []);
        setSource(data.source || "");
      })
      .catch(() => setCandles([]));
  }, [mint, demo]);

  if (!candles.length) {
    return <p className="muted">Price history is loading.</p>;
  }
  const pts = candles.slice(-48);
  const min = Math.min(...pts.map((c) => c.l), entry ?? Infinity);
  const max = Math.max(...pts.map((c) => c.h), entry ?? 0);
  const span = max - min || 1;
  const d = pts
    .map((c, i) => {
      const x = (i / (pts.length - 1)) * 320;
      const y = 110 - ((c.c - min) / span) * 96;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const entryY = entry != null ? 110 - ((entry - min) / span) * 96 : null;

  return (
    <div>
      <svg viewBox="0 0 320 120" width="100%" height="140" role="img" aria-label="Price since the call">
        <path d={d} fill="none" stroke="#22d39a" strokeWidth="2.2" />
        {entryY != null ? (
          <line x1="0" x2="320" y1={entryY} y2={entryY} stroke="#9945FF" strokeDasharray="4 4" />
        ) : null}
      </svg>
      {source ? <p className="source-note">Chart source: {source}</p> : null}
    </div>
  );
}
