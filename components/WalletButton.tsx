"use client";

import { WalletReadyState } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import { shortWallet } from "@/lib/format";

const WALLETS = [
  {
    name: "Phantom",
    match: "phantom",
    href: "https://phantom.app/download",
    mark: "P",
    color: "#ab9ff2",
  },
  {
    name: "Solflare",
    match: "solflare",
    href: "https://solflare.com/download",
    mark: "S",
    color: "#fc822b",
  },
  {
    name: "Backpack",
    match: "backpack",
    href: "https://backpack.app/download",
    mark: "B",
    color: "#e33e3f",
  },
] as const;

function installed(name: string) {
  if (typeof window === "undefined") return false;
  const w = window as typeof window & {
    phantom?: { solana?: unknown };
    solflare?: { isSolflare?: boolean };
    backpack?: unknown;
    solana?: { isPhantom?: boolean };
  };
  if (name === "phantom") return Boolean(w.phantom?.solana || w.solana?.isPhantom);
  if (name === "solflare") return Boolean(w.solflare?.isSolflare);
  return Boolean(w.backpack);
}

export function WalletButton() {
  const { publicKey, signMessage, disconnect, connected, wallets, select, connect, connecting } = useWallet();
  const [session, setSession] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/auth/me");
    const data = await res.json();
    setSession(data.wallet ?? null);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const rows = useMemo(
    () =>
      WALLETS.map((item) => {
        const adapter = wallets.find((w) => w.adapter.name.toLowerCase().includes(item.match));
        const ready = adapter?.readyState === WalletReadyState.Installed || installed(item.match);
        return { ...item, adapter, ready };
      }),
    [wallets],
  );

  async function signIn() {
    if (!publicKey || !signMessage) return;
    setBusy(true);
    setError("");
    try {
      const wallet = publicKey.toBase58();
      const nonceRes = await fetch(`/api/auth/nonce?wallet=${wallet}`);
      const nonceData = await nonceRes.json();
      if (!nonceRes.ok) throw new Error(nonceData.error || "Could not start sign-in.");
      const signed = await signMessage(new TextEncoder().encode(nonceData.message));
      const verify = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet,
          message: nonceData.message,
          signature: bs58.encode(signed),
        }),
      });
      const verifyData = await verify.json();
      if (!verify.ok) throw new Error(verifyData.error || "Sign-in failed.");
      setSession(wallet);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (connected && publicKey && !session && open) {
      signIn();
    }
    // Sign once the chosen wallet connects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, publicKey, session, open]);

  useEffect(() => {
    if (!pending) return;
    const found = wallets.find((w) => w.adapter.name === pending);
    if (!found) return;
    connect().catch((err) => setError(err instanceof Error ? err.message : "Could not connect."));
    setPending(null);
  }, [pending, wallets, connect]);

  async function choose(name: string, adapterName?: string, ready?: boolean) {
    setError("");
    if (!ready || !adapterName) return;
    select(adapterName as never);
    setPending(adapterName);
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    await disconnect();
    setSession(null);
  }

  if (session) {
    return (
      <button className="btn ghost" onClick={signOut} type="button">
        {shortWallet(session)}
      </button>
    );
  }

  return (
    <div className="stack" style={{ gap: 6 }}>
      <button
        className="btn mint"
        onClick={() => (connected ? signIn() : setOpen(true))}
        disabled={busy || connecting}
        type="button"
      >
        {busy || connecting ? "Signing…" : connected ? "Sign in" : "Connect wallet"}
      </button>
      {error && !open ? <span className="error">{error}</span> : null}
      {open && typeof document !== "undefined" ? createPortal(
        <div className="wallet-backdrop" onClick={() => setOpen(false)}>
          <div className="wallet-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Connect a wallet">
            <div className="mono">Wallet</div>
            <h2 className="display" style={{ margin: "8px 0 6px", fontSize: 36 }}>Connect</h2>
            <p className="muted" style={{ marginTop: 0 }}>Choose Phantom, Solflare, or Backpack. Then sign a message to open your desk.</p>
            {rows.map((row) =>
              row.ready ? (
                <button
                  key={row.name}
                  className="wallet-option"
                  type="button"
                  onClick={() => choose(row.name, row.adapter?.adapter.name, row.ready)}
                >
                  <span>
                    <i className="wallet-mark" style={{ background: row.color }}>{row.mark}</i>
                    {row.name}
                  </span>
                  <span className="mono">Installed</span>
                </button>
              ) : (
                <a key={row.name} className="wallet-option" href={row.href} target="_blank" rel="noreferrer">
                  <span>
                    <i className="wallet-mark" style={{ background: row.color }}>{row.mark}</i>
                    {row.name}
                  </span>
                  <span className="mono">Not installed</span>
                </a>
              ),
            )}
            {error ? <p className="error">{error}</p> : null}
            <button className="btn ghost" type="button" style={{ marginTop: 14 }} onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

export function useSessionWallet() {
  const [wallet, setWallet] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setWallet(d.wallet ?? null))
      .catch(() => setWallet(null));
  }, []);
  return wallet;
}
