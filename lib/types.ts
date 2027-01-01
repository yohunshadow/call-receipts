export type User = {
  wallet: string;
  name: string;
  createdAt: string;
};

export type Group = {
  id: string;
  name: string;
  inviteCode?: string;
  owner: string;
  members: string[];
  createdAt: string;
};

export type Call = {
  id: string;
  wallet: string;
  groupId: string | null;
  mint: string;
  symbol: string;
  name: string;
  note: string;
  entryPrice: number;
  entryAt: string;
  signature: string;
  message: string;
};

export type PocketRecord = {
  wallet: string;
  cardId: string | null;
  paymentId: string | null;
  paymentStatus: string | null;
  checkoutUrl: string | null;
  payAddress: string | null;
  payAmount: number | null;
  mode: "live" | "sandbox" | "mock";
  createdAt: string;
};

export type Database = {
  version: 1;
  users: Record<string, User>;
  groups: Record<string, Group>;
  calls: Record<string, Call>;
  nonces: Record<string, { nonce: string; message: string; expiresAt: number }>;
  sessions: Record<string, { wallet: string; expiresAt: number }>;
  pockets: Record<string, PocketRecord>;
  webhookIds: Record<string, number>;
};

export type TokenInfo = {
  mint: string;
  symbol: string;
  name: string;
  logo?: string | null;
  decimals?: number;
  change24h?: number;
  mcap?: number;
  liquidity?: number;
  volume24h?: number;
  holders?: number;
  supply?: number;
  spark?: number[];
  trendingRank?: number | null;
  stock?: boolean;
  price: number | null;
};

export type Candle = {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
};

export type Trade = {
  id: string;
  side: "buy" | "sell";
  usd: number;
  amount: number;
  price: number;
  wallet: string;
  tx: string;
  at: string;
};

export type Holder = {
  wallet: string;
  amount: number;
  pct: number;
};

export type CallView = Call & {
  callerName: string;
  currentPrice: number | null;
  returnPct: number | null;
  demo: boolean;
};

export type CallerStats = {
  wallet: string;
  name: string;
  demo: boolean;
  calls: number;
  wins: number;
  winRate: number;
  avgReturn: number;
  history: CallView[];
};
