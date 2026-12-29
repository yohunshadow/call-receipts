"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Group } from "@/lib/types";

export default function GroupsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/groups?demo=1");
    const data = await res.json();
    setGroups(data.groups ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create the group.");
      return;
    }
    setName("");
    load();
  }

  async function joinGroup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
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
    window.location.href = `/groups/${data.group.id}${data.demo ? "?demo=1" : ""}`;
  }

  return (
    <main className="page">
      <h1 className="section-title">Groups</h1>
      <p className="lede">Create a desk, or join one with an invite code. Sample groups are labeled and stay separate from real ones.</p>
      <div className="grid-2" style={{ marginTop: 24 }}>
        <form className="card-plain stack" onSubmit={createGroup}>
          <div className="field">
            <label htmlFor="name">New group</label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Frost Desk" />
          </div>
          <button className="btn mint" type="submit">Create group</button>
        </form>
        <form className="card-plain stack" onSubmit={joinGroup}>
          <div className="field">
            <label htmlFor="code">Invite code</label>
            <input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="FROST1" />
          </div>
          <button className="btn" type="submit">Join group</button>
        </form>
      </div>
      {error ? <p className="error">{error}</p> : null}
      <div className="list" style={{ marginTop: 28 }}>
        {groups.map((g) => (
          <Link className="item" key={g.id} href={`/groups/${g.id}${g.id.startsWith("demo_") ? "?demo=1" : ""}`}>
            <span>
              <strong>{g.name}</strong>
              {g.id.startsWith("demo_") ? <span className="muted"> sample</span> : null}
            </span>
            <span className="mono">{g.inviteCode}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
