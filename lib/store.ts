import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { Database } from "./types";

const REDIS_KEY = "call-receipts:db";
const FILE_PATH = path.join(process.cwd(), ".data", "store.json");

type MemoryBag = { db: Database | null; queue: Promise<unknown> };

const g = globalThis as typeof globalThis & { __crStore?: MemoryBag };

function bag(): MemoryBag {
  if (!g.__crStore) g.__crStore = { db: null, queue: Promise.resolve() };
  return g.__crStore;
}

export function emptyDb(): Database {
  return {
    version: 1,
    users: {},
    groups: {},
    calls: {},
    nonces: {},
    sessions: {},
    pockets: {},
    webhookIds: {},
  };
}

function normalize(raw: unknown): Database {
  const base = emptyDb();
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Partial<Database>;
  return {
    version: 1,
    users: data.users ?? {},
    groups: data.groups ?? {},
    calls: data.calls ?? {},
    nonces: data.nonces ?? {},
    sessions: data.sessions ?? {},
    pockets: data.pockets ?? {},
    webhookIds: data.webhookIds ?? {},
  };
}

function redisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return { url: url.replace(/\/$/, ""), token };
  return null;
}

export function storageKind(): "upstash" | "file" {
  return redisConfig() ? "upstash" : "file";
}

async function redisCommand(command: unknown[]) {
  const cfg = redisConfig();
  if (!cfg) throw new Error("Redis is not configured");
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis request failed (${res.status})`);
  }
  const json = (await res.json()) as { result?: unknown; error?: string };
  if (json.error) throw new Error(json.error);
  return json.result;
}

async function readDb(): Promise<Database> {
  if (redisConfig()) {
    const result = await redisCommand(["GET", REDIS_KEY]);
    if (!result) {
      const fresh = emptyDb();
      await redisCommand(["SET", REDIS_KEY, JSON.stringify(fresh)]);
      return fresh;
    }
    return normalize(typeof result === "string" ? JSON.parse(result) : result);
  }

  const mem = bag();
  if (mem.db) return mem.db;
  try {
    const text = await readFile(FILE_PATH, "utf8");
    mem.db = normalize(JSON.parse(text));
  } catch {
    mem.db = emptyDb();
    await persistFile(mem.db);
  }
  return mem.db;
}

async function persistFile(db: Database) {
  await mkdir(path.dirname(FILE_PATH), { recursive: true });
  await writeFile(FILE_PATH, JSON.stringify(db, null, 2), "utf8");
}

async function writeDb(db: Database) {
  if (redisConfig()) {
    await redisCommand(["SET", REDIS_KEY, JSON.stringify(db)]);
    return;
  }
  bag().db = db;
  try {
    await persistFile(db);
  } catch {
    // Serverless disks can be read-only; memory still holds the session for this instance.
  }
}

export async function withDb<T>(fn: (db: Database) => Promise<T> | T): Promise<T> {
  const mem = bag();
  const run = mem.queue.then(async () => {
    const db = await readDb();
    const result = await fn(db);
    await writeDb(db);
    return result;
  });
  mem.queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function readOnlyDb(): Promise<Database> {
  return readDb();
}
