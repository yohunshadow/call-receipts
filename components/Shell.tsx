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

function DemoBanner() {
  const params = useSearchParams();
  const demo = params.get("demo") === "1";
  if (!demo) return null;
  return (
    <div className="banner">
      <strong>Demo mode.</strong> Sample groups, callers, and calls sit beside live prices. They stay separate from real wallet data.
    </div>
  );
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
          <Link className="btn ghost" href="/?demo=1">
            Demo
          </Link>
          <WalletButton />
        </div>
      </header>
      <Suspense fallback={null}>
        <DemoBanner />
      </Suspense>
      {children}
      <div className="colossal" aria-hidden>
        RECEIPT
      </div>
      <footer className="footer">
        <span>Permanent calls. Live prices from Vibed Terminal.</span>
        <span>Not financial advice.</span>
      </footer>
    </div>
  );
}
