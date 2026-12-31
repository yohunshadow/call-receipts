"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Cursor } from "./Cursor";
import { WalletButton } from "./WalletButton";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/tokens", label: "Tokens" },
  { href: "/groups", label: "Groups" },
  { href: "/leaderboard", label: "Board" },
  { href: "/pocket", label: "Pocket" },
];

function DemoChip() {
  const params = useSearchParams();
  if (params.get("demo") !== "1") return null;
  return <span className="demo-chip">Demo sample</span>;
}

function Nav() {
  const path = usePathname();
  const params = useSearchParams();
  const demo = params.get("demo") === "1";
  const q = demo ? "?demo=1" : "";
  return (
    <nav className="nav">
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={`${link.href}${q}`}
          prefetch
          aria-current={path === link.href ? "page" : undefined}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <Cursor />
      <header className="topbar">
        <Link className="wordmark" href="/">
          CALL RECEIPTS
        </Link>
        <Suspense fallback={<nav className="nav" />}>
          <Nav />
        </Suspense>
        <div className="top-actions">
          <Suspense fallback={null}>
            <DemoChip />
          </Suspense>
          <Link className="btn ghost" href="/?demo=1">
            Demo
          </Link>
          <WalletButton />
        </div>
      </header>
      {children}
      <footer className="footer">
        <span>Permanent calls. Live prices from Vibed Terminal.</span>
        <span>Not financial advice.</span>
      </footer>
    </div>
  );
}
