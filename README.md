# Call Receipts

Call Receipts is a Solana social-trading app. A trader posts a call on a token, signs it with their wallet, and the server locks the live price and time. Calls cannot be edited or deleted. Groups share a weekly board. Safe Pocket sets aside USDC on a separate online virtual card so a drained trading wallet does not empty the spending balance.

This repo is meant for the owner's Vercel account. It is a Next.js App Router + TypeScript app.

## What you can do

- Sign in with Phantom, Solflare, or Backpack. The server issues a nonce, the wallet signs it, and the server verifies the ed25519 signature.
- Create or join a trading group with an invite link.
- Post a call with an optional short note. The signature is stored so anyone can verify it.
- Watch live performance from Vibed Terminal prices, with a cached GeckoTerminal fallback if Vibed is slow or down. Caller pages show win rate, average return, and full history.
- Open a token page for candles (1m to 1D), call marks, trades, holders, a plain-language buy check, and buy/sell through Vibed Terminal.
- Use Safe Pocket: set aside USDC with `POST /payments`, then view balance, transactions, reveal details, and freeze or unfreeze the virtual card.
- Share a call or caller as an OG image or a downloadable PNG.
- Open demo mode (`?demo=1`) to browse sample groups, callers, and calls on real tokens with live prices. Sample data stays separate from real wallet data.

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use **Demo** in the header, or add `?demo=1`.

Live app: [https://call-receipts.vercel.app](https://call-receipts.vercel.app)

Demo: [https://call-receipts.vercel.app/?demo=1](https://call-receipts.vercel.app/?demo=1)

Hosted terminal: [https://vibed.cards/t/callreceipts](https://vibed.cards/t/callreceipts)

`npm run build` must pass before deploy.

## Environment variables

Set these on Vercel:

| Name | Required | Notes |
| --- | --- | --- |
| `SESSION_SECRET` | Yes | Long random string for signed session cookies. Production sign-in fails closed if this is missing. |
| `NEXT_PUBLIC_VIBED_TERMINAL_KEY` | Yes | Publishable Terminal key. Default in code: `pk_term_fbf95294373d9878ad25395153f56376`. |
| `VIBED_API_KEY` | For real/sandbox cards | Server only. A `vbd_test_` key runs sandbox. If missing, Safe Pocket uses a labeled mock. |
| `VIBED_WEBHOOK_SECRET` | For webhooks | Server only. Used to verify `X-Vibed-Signature` (HMAC-SHA256 of the raw body). |
| `KV_REST_API_URL` and `KV_REST_API_TOKEN` | One storage option | Upstash Redis / Vercel KV REST. |
| `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` | Alternative | Same Redis store, alternate names. |
| `BLOB_READ_WRITE_TOKEN` | Alternative | Vercel Blob. Used when Redis is not configured. |

Never put `VIBED_API_KEY` or `VIBED_WEBHOOK_SECRET` in the browser.

## Storage

Use either **Upstash Redis** (or Vercel KV) or **Vercel Blob**.

- Redis: set `KV_REST_API_URL` and `KV_REST_API_TOKEN`, or the `UPSTASH_REDIS_*` names. The app stores one JSON document at key `call-receipts:db`.
- Blob: set `BLOB_READ_WRITE_TOKEN`. The app stores a private blob at `call-receipts/private-db.json`. An older public `call-receipts/db.json` is migrated and deleted on the next successful read.

The schema is created on first read. If neither store is configured, the app keeps working from memory and a local `.data/store.json` file. A missing store does not crash production pages, but Vercel Hobby will not keep that memory across instances, so provision Redis or Blob before real use.

## Cards and sandbox

Safe Pocket always talks about a **virtual card**.

- No `VIBED_API_KEY`: labeled mock. Simulate payment and a purchase from the Pocket page.
- `vbd_test_` key: sandbox. After `POST /payments`, use **Simulate payment**, which calls `POST /sandbox/payments/{id}/pay`.
- Live key: the user pays the checkout link. The page polls payment status and handles `202` processing and `activation_pending`.

Webhook URL: `https://call-receipts.vercel.app/api/webhooks/vibed`.

The weekly top-caller reward is shown only as a sandbox demo.

## Terminal trading

The token page quotes, builds, asks the wallet to sign, then submits through Vibed Terminal. Successful trades show a Solscan link. The buy check is not financial advice.

## Demo mode

Sample callers, groups, tokens, and prices are local sample data. Demo mode (`?demo=1`) does not call Vibed or any other price service. Sample rows stay labeled and are never written into the real store.
