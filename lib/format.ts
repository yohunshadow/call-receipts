export function shortWallet(wallet: string, size = 4) {
  if (!wallet) return "";
  if (wallet.length <= size * 2 + 1) return wallet;
  return `${wallet.slice(0, size)}…${wallet.slice(-size)}`;
}

export function formatUsd(value: number | null | undefined, digits?: number) {
  if (value == null || Number.isNaN(value)) return "—";
  const abs = Math.abs(value);
  const d =
    digits ??
    (abs >= 1000 ? 2 : abs >= 1 ? 4 : abs >= 0.01 ? 6 : abs >= 0.0001 ? 8 : 10);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Math.min(d, 2),
    maximumFractionDigits: d,
  }).format(value);
}

export function formatCompact(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatMoneyCompact(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return `$${formatCompact(value)}`;
}

export function formatPct(value: number | null | undefined, digits = 2) {
  if (value == null || Number.isNaN(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}

export function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatClock(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(d);
}

export function solscanTx(sig: string) {
  return `https://solscan.io/tx/${sig}`;
}

export function solscanAccount(wallet: string) {
  return `https://solscan.io/account/${wallet}`;
}
