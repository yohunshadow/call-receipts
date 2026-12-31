"use client";

import { useEffect, useState } from "react";
import { GlassCard } from "@/components/GlassCard";
import { formatUsd } from "@/lib/format";

type PocketState = {
  mode: string;
  labeledSandbox: boolean;
  card: {
    last4?: string;
    balance_usd?: number;
    frozen?: boolean;
    activation_pending?: boolean;
    status?: string;
  } | null;
  payment: { status?: string; pay_address?: string; checkout_url?: string; pay_amount?: number } | null;
  transactions: { id: string; description: string; amount_usd: number; status: string; date: string }[];
  record: { checkoutUrl?: string | null; payAddress?: string | null; payAmount?: number | null } | null;
};

export default function PocketPage() {
  const [state, setState] = useState<PocketState | null>(null);
  const [amount, setAmount] = useState("25");
  const [error, setError] = useState("");
  const [reveal, setReveal] = useState<Record<string, string | null> | null>(null);
  const [needAuth, setNeedAuth] = useState(false);
  const demo = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "1";

  async function load() {
    const me = await fetch("/api/auth/me").then((r) => r.json());
    if (!me.wallet) {
      if (demo) {
        const sample = await fetch("/api/pocket/demo").then((r) => r.json());
        setNeedAuth(false);
        setState((prev) => ({
          ...sample,
          card: sample.card
            ? { ...sample.card, frozen: prev?.card?.frozen ?? sample.card.frozen }
            : sample.card,
        }));
        return;
      }
      setNeedAuth(true);
      return;
    }
    const res = await fetch("/api/pocket");
    const data = await res.json();
    if (res.status === 401) {
      setNeedAuth(true);
      return;
    }
    if (!res.ok) {
      setError(data.error || "Could not load Safe Pocket.");
      return;
    }
    setNeedAuth(false);
    setState(data);
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
    // Load once on mount, then poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startPay() {
    if (state && "demo" in state && (state as { demo?: boolean }).demo) {
      setError("This is a sample Pocket. Sign in to set aside USDC on a real virtual card.");
      return;
    }
    setError("");
    const res = await fetch("/api/pocket", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amountUsd: Number(amount) }),
    });
    const data = await res.json();
    if (!res.ok && res.status !== 202) {
      setError(data.error || "Could not start payment.");
      return;
    }
    load();
  }

  async function simulate(kind: "pay" | "spend") {
    if (state && (state as { demo?: boolean }).demo) {
      setError("Sample Pocket activity is already shown. Sign in to simulate a sandbox payment.");
      return;
    }
    const res = await fetch("/api/pocket/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, amountUsd: 12.5 }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || "Simulation failed.");
    load();
  }

  async function freeze(frozen: boolean) {
    if (state && (state as { demo?: boolean }).demo) {
      setState({ ...state, card: state.card ? { ...state.card, frozen } : state.card });
      return;
    }
    const res = await fetch("/api/pocket/freeze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frozen }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || "Could not update the virtual card.");
    load();
  }

  async function showDetails() {
    if (state && (state as { demo?: boolean }).demo) {
      setReveal({
        number: "4242424242424242",
        cvv: "123",
        expiry: "12/29",
        billing_address: "Sample billing address",
      });
      return;
    }
    const res = await fetch("/api/pocket/reveal", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not reveal details.");
      return;
    }
    setReveal(data);
  }

  const frozen = Boolean(state?.card?.frozen);
  const pending = Boolean(state?.card?.activation_pending);
  const processing = state?.payment?.status === "processing" || state?.payment?.status === "paid";

  return (
    <main className="page page-wide">
      <h1 className="section-title">Safe Pocket</h1>
      <p className="lede">
        Set aside USDC on a separate online virtual card. Trading stays in the wallet. Spending stays on the card.
      </p>
      {state?.labeledSandbox !== false ? (
        <p className="demo-chip">Sandbox or mock mode. No real money moves.</p>
      ) : null}
      {needAuth ? (
        <div className="stack" style={{ marginTop: 24 }}>
          <p>Sign in with your wallet to open Safe Pocket. Judges can still browse sample calls from the home page.</p>
          {demo ? (
            <p className="banner">Demo Pocket is a labeled sample. Connect a wallet to open a real or sandbox virtual card.</p>
          ) : null}
          <GlassCard frozen={false} />
        </div>
      ) : (
        <div className="grid-2" style={{ marginTop: 24 }}>
          <div className="card-plain" style={{ minHeight: 560, overflow: "visible" }}>
            <GlassCard frozen={frozen} />
          </div>
          <div className="stack">
            <div className="receipt">
              <div className="mono">Virtual card</div>
              <h3>{state?.card ? formatUsd(state.card.balance_usd) : "No card yet"}</h3>
              <div className="row"><span>Last 4</span><span>{state?.card?.last4 ?? "—"}</span></div>
              <div className="row"><span>Status</span><span>{frozen ? "Frozen" : pending ? "Switching on" : state?.card?.status ?? "—"}</span></div>
              <div className="row"><span>Mode</span><span>{state?.mode ?? "—"}</span></div>
            </div>
            {pending ? <p>Switching on… this can take a few minutes after the first load.</p> : null}
            {processing ? <p>Payment is processing. The virtual card updates when the load lands.</p> : null}
            <div className="field">
              <label htmlFor="amt">USDC to set aside</label>
              <input id="amt" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <button className="btn mint" type="button" onClick={startPay}>Set aside USDC</button>
            {state?.record?.checkoutUrl ? (
              <a className="btn ghost" href={state.record.checkoutUrl} target="_blank" rel="noreferrer">Open checkout</a>
            ) : null}
            {state?.record?.payAddress ? <p className="muted">Pay {state.record.payAmount} USDC to {state.record.payAddress}</p> : null}
            <div className="card-plain">
              <p className="mono">Card actions</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                {state?.labeledSandbox ? (
                  <>
                    <button className="btn ghost" type="button" onClick={() => simulate("pay")}>Simulate payment</button>
                    <button className="btn ghost" type="button" onClick={() => simulate("spend")}>Simulate purchase</button>
                  </>
                ) : null}
                {state?.card ? (
                  <>
                    <button className="btn" type="button" onClick={() => freeze(!frozen)}>{frozen ? "Unfreeze" : "Freeze"}</button>
                    <button className="btn ghost" type="button" onClick={showDetails}>Show details</button>
                  </>
                ) : null}
              </div>
            </div>
            {reveal ? (
              <div className="receipt">
                <div className="row"><span>Number</span><span>{reveal.number ?? "See secure page"}</span></div>
                <div className="row"><span>Expiry</span><span>{reveal.expiry ?? "—"}</span></div>
                <div className="row"><span>CVV</span><span>{reveal.cvv ?? "—"}</span></div>
                {reveal.details_url ? <a href={reveal.details_url} target="_blank" rel="noreferrer">Open secure details</a> : null}
              </div>
            ) : null}
            {error ? <p className="error">{error}</p> : null}
            <div className="card-plain">
              <h2 className="display" style={{ marginTop: 0, fontSize: 28 }}>Transactions</h2>
              {(state?.transactions ?? []).length === 0 ? <p className="muted">No card activity yet.</p> : null}
              {(state?.transactions ?? []).map((tx) => (
                <div className="row" key={tx.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderTop: "1px dashed var(--line)" }}>
                  <span>{tx.description}</span>
                  <span>{formatUsd(tx.amount_usd)}</span>
                </div>
              ))}
            </div>
            <p className="muted">Weekly top-caller reward: sandbox demo only. No live payout is sent from this screen.</p>
          </div>
        </div>
      )}
    </main>
  );
}
