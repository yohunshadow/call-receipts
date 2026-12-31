import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { Database } from "./types";

const REDIS_KEY = "call-receipts:db";
const BLOB_PATH = "call-receipts/db.json";
const PRIVATE_BLOB_PATH = "call-receipts/private-db.json";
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

function blobToken() {
  return process.env.BLOB_READ_WRITE_TOKEN || "";
}

export function storageKind(): "upstash" | "blob" | "memory" {
  if (redisConfig()) return "upstash";
  if (blobToken()) return "blob";
  return "memory";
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

async function readPrivateBlob(): Promise<Database | null> {
  const token = blobToken();
  if (!token) return null;
  const { get } = await import("@vercel/blob");
  const result = await get(PRIVATE_BLOB_PATH, {
    access: "private",
    token,
    useCache: false,
  });
  if (!result?.stream) return null;
  const text = await new Response(result.stream).text();
  return normalize(JSON.parse(text));
}

async function readLegacyPublicBlob(): Promise<Database | null> {
  const token = blobToken();
  if (!token) return null;
  const { list } = await import("@vercel/blob");
  const found = await list({ prefix: BLOB_PATH, token, limit: 1 });
  const url = found.blobs[0]?.url;
  if (!url) return null;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return null;
  return normalize(await res.json());
}

async function deleteLegacyPublicBlob() {
  const token = blobToken();
  if (!token) return;
  const { del, list } = await import("@vercel/blob");
  const found = await list({ prefix: BLOB_PATH, token, limit: 5 });
  const urls = found.blobs.map((blob) => blob.url);
  if (urls.length) await del(urls, { token });
}

async function writeBlob(db: Database) {
  const token = blobToken();
  if (!token) return;
  const { put } = await import("@vercel/blob");
  await put(PRIVATE_BLOB_PATH, JSON.stringify(db), {
    access: "private",
    token,
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
  await deleteLegacyPublicBlob();
}

async function readBlob(): Promise<Database | null> {
  const current = await readPrivateBlob();
  if (current) return current;
  const legacy = await readLegacyPublicBlob();
  if (!legacy) return null;
  await writeBlob(legacy);
  return legacy;
}

async function readDb(): Promise<Database> {
  try {
    if (redisConfig()) {
      const result = await redisCommand(["GET", REDIS_KEY]);
      if (!result) {
        const fresh = emptyDb();
        await redisCommand(["SET", REDIS_KEY, JSON.stringify(fresh)]);
        return fresh;
      }
      return normalize(typeof result === "string" ? JSON.parse(result) : result);
    }

    if (blobToken()) {
      const fromBlob = await readBlob();
      if (fromBlob) return fromBlob;
      const fresh = emptyDb();
      await writeBlob(fresh);
      return fresh;
    }
  } catch {
    // Fall through to memory/file so a missing or failing store never crashes a page.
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
  try {
    await mkdir(path.dirname(FILE_PATH), { recursive: true });
    await writeFile(FILE_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch {
    // Read-only disks keep the in-memory copy.
  }
}

async function writeDb(db: Database) {
  bag().db = db;
  try {
    if (redisConfig()) {
      await redisCommand(["SET", REDIS_KEY, JSON.stringify(db)]);
      return;
    }
    if (blobToken()) {
      await writeBlob(db);
      return;
    }
  } catch {
    // Keep the request alive even if the remote store is briefly unavailable.
  }
  await persistFile(db);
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
  try {
    return await readDb();
  } catch {
    return bag().db ?? emptyDb();
  }
}
