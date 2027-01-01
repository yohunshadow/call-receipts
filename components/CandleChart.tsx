"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CallView, Candle } from "@/lib/types";
import { formatUsd } from "@/lib/format";

const TFS = ["1m", "5m", "15m", "1h", "4h", "1D"] as const;

function padSafe(width: number) {
  return Math.max(24, width / 2 - 70);
}

function formatAxisTime(ts: number, tf: string) {
  const d = new Date(ts * 1000);
  if (tf === "1D") {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function CandleChart({ mint, calls, demo = false }: { mint: string; calls: CallView[]; demo?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hoverX = useRef(0);
  const hoverDraw = useRef(0);
  const [tf, setTf] = useState<(typeof TFS)[number]>("15m");
  const [candles, setCandles] = useState<Candle[]>([]);
  const [hover, setHover] = useState<number | null>(null);
  const [progress, setProgress] = useState(1);
  const [width, setWidth] = useState(640);
  const [error, setError] = useState("");
  const [source, setSource] = useState("");
  const [loading, setLoading] = useState(true);
  const reduced = useMemo(
    () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  useEffect(() => {
    let alive = true;
    setError("");
    setLoading(true);
    fetch(`/api/terminal?path=${encodeURIComponent(`/tokens/${mint}/candles?tf=${tf}`)}${demo ? "&demo=1" : ""}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Could not load candles.");
        if (alive) {
          setCandles(data.candles ?? []);
          setSource(data.source || "");
          setError(data.candles?.length ? "" : "No candles are available for this timeframe yet.");
        }
      })
      .catch(() => alive && setError("No candles are available for this timeframe yet."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [mint, tf, demo]);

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
    let raf = 0;
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const drawWidth = Math.max(280, width);
      const height = 420;
      canvas.width = Math.floor(drawWidth * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = "100%";
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#f7f8fb";
      ctx.fillRect(0, 0, drawWidth, height);
      if (!candles.length) {
        ctx.fillStyle = "#525b6b";
        ctx.font = "13px Plus Jakarta Sans, sans-serif";
        ctx.fillText(loading ? "Loading candles…" : "No candles to draw yet.", padSafe(drawWidth), 210);
        return;
      }

      const pad = { l: 86, r: 16, t: 18, b: 36 };
      const visible = candles.slice(-80);
      const min = Math.min(...visible.map((c) => c.l));
      const max = Math.max(...visible.map((c) => c.h));
      const span = max - min || 1;
      const innerW = drawWidth - pad.l - pad.r;
      const innerH = height - pad.t - pad.b;
      const slot = innerW / visible.length;
      const drawCount = Math.max(1, Math.floor(visible.length * progress));
      const yOf = (price: number) => pad.t + ((max - price) / span) * innerH;

      ctx.strokeStyle = "rgba(17,18,21,0.12)";
      ctx.fillStyle = "#525b6b";
      ctx.font = "11px JetBrains Mono, monospace";
      for (let i = 0; i < 4; i++) {
        const price = max - (span * i) / 3;
        const y = yOf(price);
        ctx.beginPath();
        ctx.moveTo(pad.l, y);
        ctx.lineTo(drawWidth - pad.r, y);
        ctx.stroke();
        ctx.fillText(formatUsd(price), 4, y + 4);
      }
      const ticks = [0, Math.floor(visible.length / 2), visible.length - 1];
      for (const i of ticks) {
        const x = pad.l + i * slot + slot / 2;
        ctx.fillText(formatAxisTime(visible[i].t, tf), x - 18, height - 12);
      }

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
        ctx.fillRect(x - Math.max(2, slot * 0.28), top, Math.max(4, slot * 0.56), Math.max(1.5, bot - top));
      }

      for (const call of calls) {
        const t = Math.floor(+new Date(call.entryAt) / 1000);
        let idx = visible.findIndex((c) => c.t >= t);
        if (idx < 0) idx = visible.length - 1;
        const x = pad.l + idx * slot + slot / 2;
        const y = yOf(call.entryPrice);
        ctx.fillStyle = "#9945FF";
        ctx.beginPath();
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x + 6, y);
        ctx.lineTo(x, y + 7);
        ctx.lineTo(x - 6, y);
        ctx.closePath();
        ctx.fill();
        ctx.font = "10px JetBrains Mono, monospace";
        ctx.fillText(call.callerName.split(" ")[0], x + 8, y - 8);
      }

      if (hover != null && visible[hover]) {
        const target = pad.l + hover * slot + slot / 2;
        hoverDraw.current += (target - hoverDraw.current) * (reduced ? 1 : 0.28);
        const x = hoverDraw.current || target;
        const c = visible[hover];
        ctx.strokeStyle = "rgba(153, 69, 255, 0.7)";
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x, pad.t);
        ctx.lineTo(x, height - pad.b);
        ctx.moveTo(pad.l, yOf(c.c));
        ctx.lineTo(drawWidth - pad.r, yOf(c.c));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#9945FF";
        ctx.beginPath();
        ctx.arc(x, yOf(c.c), 4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduced && hover != null) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [candles, hover, progress, calls, width, tf, reduced, loading]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => setWidth(Math.max(280, wrap.clientWidth - 28));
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
    hoverX.current = x;
    const visible = candles.slice(-80);
    const padL = 86;
    const padR = 18;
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
          <button key={item} type="button" aria-pressed={tf === item} onClick={() => setTf(item)}>
            {item}
          </button>
        ))}
      </div>
      {error ? <p className="error">{error}</p> : null}
      {source ? <p className="source-note">Chart source: {source}. Diamonds mark call entries.</p> : null}
      <canvas
        ref={canvasRef}
        className="chart-canvas"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      />
      {tip ? (
        <div
          className="tooltip"
          style={{
            left: Math.min(width - 40, Math.max(80, hoverX.current)),
            top: 118,
            opacity: 1,
          }}
        >
          {formatAxisTime(tip.t, tf)} · O {formatUsd(tip.o)} H {formatUsd(tip.h)} L {formatUsd(tip.l)} C {formatUsd(tip.c)}
        </div>
      ) : null}
    </div>
  );
}
