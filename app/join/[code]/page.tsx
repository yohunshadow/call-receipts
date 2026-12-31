"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

export default function JoinPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [error, setError] = useState("");

  async function join() {
    const res = await fetch("/api/groups/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not join.");
      return;
    }
    router.push(`/groups/${data.group.id}${data.demo ? "?demo=1" : ""}`);
  }

  return (
    <main className="page">
      <h1 className="section-title">Join this desk</h1>
      <p className="lede">Invite code {code}. Sign in first if this is a real group.</p>
      <button className="btn mint" type="button" onClick={join}>Join group</button>
      {error ? <p className="error">{error}</p> : null}
    </main>
  );
}
