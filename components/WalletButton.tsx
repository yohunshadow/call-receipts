"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import bs58 from "bs58";
import { useCallback, useEffect, useState } from "react";
import { shortWallet } from "@/lib/format";

export function WalletButton() {
  const { publicKey, signMessage, disconnect, connected } = useWallet();
  const { setVisible } = useWalletModal();
  const [session, setSession] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const res = await fetch("/api/auth/me");
    const data = await res.json();
    setSession(data.wallet ?? null);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function signIn() {
    if (!publicKey || !signMessage) {
      setVisible(true);
      return;
    }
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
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
      <button className="btn mint" onClick={connected ? signIn : () => setVisible(true)} disabled={busy} type="button">
        {busy ? "Signing…" : connected ? "Sign in" : "Connect wallet"}
      </button>
      {error ? <span className="error">{error}</span> : null}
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
