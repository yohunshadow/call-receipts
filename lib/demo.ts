import type { Call, Group, User } from "./types";

export const DEMO_USERS: User[] = [
  {
    wallet: "8bEWuZu7yeKMWVT8TYHdtXEu6DsCqGqamSA5T4oW5aDA",
    name: "Mira Chen",
    createdAt: "2026-12-20T09:12:00.000Z",
  },
  {
    wallet: "FSqs5DRq6tUYvVzvTR6C8o3rRESUtGaggHezAzMhdcce",
    name: "Jules Okonkwo",
    createdAt: "2026-12-20T10:04:00.000Z",
  },
  {
    wallet: "49XUSR4dVj85d96xHNbwEyj8q576aLPbSrUPxSx6FWQE",
    name: "Oren Hale",
    createdAt: "2026-12-21T08:40:00.000Z",
  },
  {
    wallet: "2TBzLvNXzcvxWnzxctsXtVUdsYdK3dLhh7xLqZJfoS2a",
    name: "Sable Quinn",
    createdAt: "2026-12-21T11:18:00.000Z",
  },
  {
    wallet: "Hc4wr3uP5egCWrPnHzAXN5vzxuLnpVW2CBWjjnLuZG2N",
    name: "Kit Navarro",
    createdAt: "2026-12-22T07:55:00.000Z",
  },
];

export const DEMO_GROUPS: Group[] = [
  {
    id: "demo_frost",
    name: "Frost Desk",
    inviteCode: "FROST1",
    owner: DEMO_USERS[0].wallet,
    members: DEMO_USERS.map((u) => u.wallet),
    createdAt: "2026-12-20T09:00:00.000Z",
  },
  {
    id: "demo_tape",
    name: "Night Tape",
    inviteCode: "TAPE22",
    owner: DEMO_USERS[2].wallet,
    members: [DEMO_USERS[2].wallet, DEMO_USERS[3].wallet, DEMO_USERS[4].wallet],
    createdAt: "2026-12-21T08:00:00.000Z",
  },
];

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const WIF = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";
const VIBED = "3maK8amcCxaCg21BBdMyJeBjcUcWcLDzMNmAG8nupump";

export const DEMO_CALLS: Call[] = [
  {
    id: "demo_call_01",
    wallet: DEMO_USERS[0].wallet,
    groupId: "demo_frost",
    mint: BONK,
    symbol: "BONK",
    name: "Bonk",
    note: "Holding the reclaim. Watching liquidity, not the timeline.",
    entryPrice: 0.00000172,
    entryAt: "2026-12-26T14:10:00.000Z",
    signature: "sample-not-a-wallet-signature",
    message: "Sample call for demo mode.",
  },
  {
    id: "demo_call_02",
    wallet: DEMO_USERS[1].wallet,
    groupId: "demo_frost",
    mint: WIF,
    symbol: "WIF",
    name: "dogwifhat",
    note: "Small size. If it loses the morning low I am wrong.",
    entryPrice: 0.128,
    entryAt: "2026-12-27T09:22:00.000Z",
    signature: "sample-not-a-wallet-signature",
    message: "Sample call for demo mode.",
  },
  {
    id: "demo_call_03",
    wallet: DEMO_USERS[2].wallet,
    groupId: "demo_tape",
    mint: VIBED,
    symbol: "Vibed",
    name: "Vibed",
    note: "Watching the first week of listings. Receipt stays up either way.",
    entryPrice: 0.0000194,
    entryAt: "2026-12-27T16:40:00.000Z",
    signature: "sample-not-a-wallet-signature",
    message: "Sample call for demo mode.",
  },
  {
    id: "demo_call_04",
    wallet: DEMO_USERS[3].wallet,
    groupId: "demo_frost",
    mint: BONK,
    symbol: "BONK",
    name: "Bonk",
    note: "Faded the spike. This one is already on the record.",
    entryPrice: 0.00000211,
    entryAt: "2026-12-28T11:05:00.000Z",
    signature: "sample-not-a-wallet-signature",
    message: "Sample call for demo mode.",
  },
  {
    id: "demo_call_05",
    wallet: DEMO_USERS[4].wallet,
    groupId: "demo_tape",
    mint: WIF,
    symbol: "WIF",
    name: "dogwifhat",
    note: "Took the bounce off the weekly open.",
    entryPrice: 0.101,
    entryAt: "2026-12-28T18:30:00.000Z",
    signature: "sample-not-a-wallet-signature",
    message: "Sample call for demo mode.",
  },
  {
    id: "demo_call_06",
    wallet: DEMO_USERS[0].wallet,
    groupId: "demo_frost",
    mint: VIBED,
    symbol: "Vibed",
    name: "Vibed",
    note: "Second look after the first print held.",
    entryPrice: 0.0000211,
    entryAt: "2026-12-29T08:12:00.000Z",
    signature: "sample-not-a-wallet-signature",
    message: "Sample call for demo mode.",
  },
];

export function isDemoId(id: string) {
  return id.startsWith("demo_");
}

export function demoUser(wallet: string) {
  return DEMO_USERS.find((u) => u.wallet === wallet) ?? null;
}

export function demoGroup(id: string) {
  return DEMO_GROUPS.find((g) => g.id === id) ?? null;
}

export function demoCall(id: string) {
  return DEMO_CALLS.find((c) => c.id === id) ?? null;
}
