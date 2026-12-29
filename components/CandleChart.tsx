"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CallView, Candle } from "@/lib/types";
import { formatUsd } from "@/lib/format";

const TFS = ["1m", "5m", "15m", "1h", "4h", "1D"] as const;

export function CandleChart({
  mint,
  calls,
}: {
  mint: string;
  calls: CallView[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [tf, setTf] = useState<(typeof TFS)[number]>("15m");
  const [candles, setCandles] = useState<Candle[]>([]);
  const [hover, setHover] = useState<number | null>(null);
  const [progress, setProgress] = useState(1);
  const [width, setWidth] = useState(640);
  const [error, setError] = useState("");
  const reduced = useMemo(
    () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  useEffect(() => {
    let alive = true;
    setError("");
    fetch(`/api/terminal?path=${encodeURIComponent(`/tokens/${mint}/candles?tf=${tf}`)}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Could not load candles.");
        if (alive) {
          setCandles(data.candles ?? []);
          setError("");
        }
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [mint, tf]);

  useEffect(() => {
    if (reduced) {
      setProgress(1);
      return;
    }
    setProgress(0);
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 700);
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [candles, reduced]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const drawWidth = Math.max(280, width);
    const height = 380;
    canvas.width = Math.floor(drawWidth * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = "100%";
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, drawWidth, height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, drawWidth, height);
    if (!candles.length) return;

    const pad = { l: 12, r: 64, t: 16, b: 24 };
    const visible = candles.slice(-80);
    const min = Math.min(...visible.map((c) => c.l));
    const max = Math.max(...visible.map((c) => c.h));
    const span = max - min || 1;
    const innerW = drawWidth - pad.l - pad.r;
    const innerH = height - pad.t - pad.b;
    const slot = innerW / visible.length;
    const drawCount = Math.max(1, Math.floor(visible.length * progress));

    const yOf = (price: number) => pad.t + ((max - price) / span) * innerH;

    for (let i = 0; i < drawCount; i++) {
      const c = visible[i];
      const x = pad.l + i * slot + slot / 2;
      const up = c.c >= c.o;
      ctx.strokeStyle = up ? "#22d39a" : "#111215";
      ctx.fillStyle = up ? "#22d39a" : "#111215";
      ctx.beginPath();
      ctx.moveTo(x, yOf(c.h));
      ctx.lineTo(x, yOf(c.l));
      ctx.stroke();
      const top = yOf(Math.max(c.o, c.c));
      const bot = yOf(Math.min(c.o, c.c));
      const h = Math.max(1.5, bot - top);
      ctx.globalAlpha = hover === i ? 1 : 0.9;
      ctx.fillRect(x - Math.max(2, slot * 0.28), top, Math.max(4, slot * 0.56), h);
      ctx.globalAlpha = 1;
    }

    for (const call of calls) {
      const t = Math.floor(+new Date(call.entryAt) / 1000);
      let idx = visible.findIndex((c) => c.t >= t);
      if (idx < 0) idx = visible.length - 1;
      const x = pad.l + idx * slot + slot / 2;
      const y = yOf(call.entryPrice);
      ctx.fillStyle = "#9945FF";
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (hover != null && visible[hover]) {
      const c = visible[hover];
      const x = pad.l + hover * slot + slot / 2;
      ctx.strokeStyle = "rgba(17,18,21,0.35)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, height - pad.b);
      ctx.moveTo(pad.l, yOf(c.c));
      ctx.lineTo(drawWidth - pad.r, yOf(c.c));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#111215";
      ctx.font = "11px IBM Plex Mono, monospace";
      ctx.fillText(formatUsd(c.c), drawWidth - pad.r + 6, yOf(c.c) + 4);
    }
  }, [candles, hover, progress, calls, width]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => setWidth(Math.max(280, wrap.clientWidth - 24));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas || !candles.length) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const visible = candles.slice(-80);
    const padL = 12;
    const padR = 64;
    const innerW = rect.width - padL - padR;
    const slot = innerW / visible.length;
    const idx = Math.max(0, Math.min(visible.length - 1, Math.floor((x - padL) / slot)));
    setHover(idx);
  }

  const visible = candles.slice(-80);
  const tip = hover != null ? visible[hover] : null;

  return (
    <div className="chart-wrap" ref={wrapRef} style={{ position: "relative" }}>
      <div className="chart-toolbar">
        {TFS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={tf === item}
            onClick={() => setTf(item)}
          >
            {item}
          </button>
        ))}
      </div>
      {error ? <p className="error">{error}</p> : null}
      <canvas
        ref={canvasRef}
        className="chart-canvas"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      />
      {tip ? (
        <div className="tooltip" style={{ left: "50%", top: 48 }}>
          O {formatUsd(tip.o)} H {formatUsd(tip.h)} L {formatUsd(tip.l)} C {formatUsd(tip.c)}
        </div>
      ) : null}
    </div>
  );
}
