"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { callMessage } from "@/lib/messages";

function NewCallForm() {
  const params = useSearchParams();
  const { publicKey, signMessage } = useWallet();
  const [mint, setMint] = useState(params.get("mint") || "");
  const [note, setNote] = useState("");
  const [groupId, setGroupId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!publicKey || !signMessage) {
      setError("Connect and sign in with your wallet first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const wallet = publicKey.toBase58();
      const postedAt = new Date().toISOString();
      const message = callMessage({ wallet, mint, note, postedAt });
      const signature = bs58.encode(await signMessage(new TextEncoder().encode(message)));
      const res = await fetch("/api/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mint, note, groupId: groupId || null, message, signature, postedAt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not post the call.");
      window.location.href = `/calls/${data.call.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post the call.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <h1 className="section-title">Post a call</h1>
      <p className="lede">You sign it. The server locks the live price and time. After that, it stays.</p>
      <form className="card-plain stack" style={{ maxWidth: 520, marginTop: 24 }} onSubmit={submit}>
        <div className="field">
          <label htmlFor="mint">Token mint</label>
          <input id="mint" value={mint} onChange={(e) => setMint(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="note">Short note</label>
          <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} />
        </div>
        <div className="field">
          <label htmlFor="group">Group id, optional</label>
          <input id="group" value={groupId} onChange={(e) => setGroupId(e.target.value)} />
        </div>
        <button className="btn mint" disabled={busy} type="submit">{busy ? "Signing…" : "Sign and print"}</button>
        {error ? <p className="error">{error}</p> : null}
      </form>
    </main>
  );
}

export default function NewCallPage() {
  return (
    <Suspense fallback={<main className="page">Loading…</main>}>
      <NewCallForm />
    </Suspense>
  );
}
