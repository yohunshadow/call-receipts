# Call Receipts

Call Receipts is a Solana social-trading app. A trader posts a call on a token, signs it with their wallet, and the server locks the live price and time. Calls cannot be edited or deleted. Groups share a weekly board. Safe Pocket sets aside USDC on a separate online virtual card so a drained trading wallet does not empty the spending balance.

This repo is meant for the owner's Vercel account. It is a Next.js App Router + TypeScript app.

## What you can do

- Sign in with Phantom, Solflare, or Backpack. The server issues a nonce, the wallet signs it, and the server verifies the ed25519 signature.
- Create or join a trading group with an invite link.
- Post a call with an optional short note. The signature is stored so anyone can verify it.
- Watch live performance from Vibed Terminal prices. Caller pages show win rate, average return, and full history.
- Open a token page for candles (1m to 1D), call marks, trades, holders, a plain-language buy check, and buy/sell through Vibed Terminal.
- Use Safe Pocket: pay yourself with `POST /payments`, then view balance, transactions, reveal details, and freeze or unfreeze the virtual card.
- Share a call or caller as an OG image or a downloadable PNG.
- Open demo mode (`?demo=1`) to browse sample groups, callers, and calls on real tokens with live prices. Sample data stays separate from real wallet data.

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use **Demo** in the header, or add `?demo=1`.

`npm run build` must pass before deploy.

## Environment variables

Set these on Vercel:

| Name | Required | Notes |
| --- | --- | --- |
| `SESSION_SECRET` | Yes | Long random string for signed session cookies. |
| `NEXT_PUBLIC_VIBED_TERMINAL_KEY` | Yes | Publishable Terminal key. Default in code: `pk_term_fbf95294373d9878ad25395153f56376`. |
| `VIBED_API_KEY` | For real/sandbox cards | Server only. A `vbd_test_` key runs sandbox. If missing, Safe Pocket uses a labeled mock. |
| `VIBED_WEBHOOK_SECRET` | For webhooks | Server only. Used to verify `X-Vibed-Signature` (HMAC-SHA256 of the raw body). |
| `KV_REST_API_URL` and `KV_REST_API_TOKEN` | Yes on Vercel Hobby | Upstash Redis / Vercel KV REST. |
| `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` | Alternative | Same Redis store, alternate names. |

Never put `VIBED_API_KEY` or `VIBED_WEBHOOK_SECRET` in the browser.

## Storage

Use **Upstash Redis** (or Vercel KV, which speaks the same REST API). Create a free Redis database, then add the REST URL and token to Vercel.

The app stores one JSON document at key `call-receipts:db` and creates the schema on first read. If Redis env vars are absent, local development falls back to `.data/store.json` (and memory if the disk is read-only).

Vercel Hobby needs Redis because the filesystem is not durable.

## Cards and sandbox

Safe Pocket always talks about a **virtual card**.

- No `VIBED_API_KEY`: labeled mock. Simulate payment and a purchase from the Pocket page.
- `vbd_test_` key: sandbox. After `POST /payments`, use **Simulate payment**, which calls `POST /sandbox/payments/{id}/pay`.
- Live key: the user pays the checkout link. The page polls payment status and handles `202` processing and `activation_pending`.

Webhook URL: `https://<your-domain>/api/webhooks/vibed`.

The weekly top-caller reward is shown only as a sandbox demo.

## Terminal trading

The token page quotes, builds, asks the wallet to sign, then submits through Vibed Terminal. Successful trades show a Solscan link. The buy check is not financial advice.

## Demo mode

Sample callers and groups use real mints (BONK, WIF, Vibed) and live Terminal prices. They are labeled sample and never written into the real store.
