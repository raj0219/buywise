# buywise.

Collect what you love. Know what it costs.

A free shopping wishlist PWA. Save products from any store, organise them into collections, and track value, budgets and purchases across 10 currencies.

```
web/        React + TypeScript + Tailwind PWA (Vite)
supabase/   Postgres schema + RLS, Storage policies, Edge Functions, tests
```

## How automatic product fetching works

When you paste or share a link, the `extract-product` edge function fetches the page **on the server** and reads:

1. **JSON-LD Product schema**: name, image, price, currency, availability, category (most big stores: Flipkart, Nike, Zara, Apple, IKEA…)
2. **Store-specific markup** where JSON-LD is often missing: Amazon (title, hi-res image, the displayed price rather than the MRP) and Myntra (embedded page data)
3. **Open Graph / product meta tags**
4. The page `<title>` as a last resort

It never guesses. A price without a stated currency is dropped. CAPTCHA and "robot check" pages are detected and rejected. Anything missing is highlighted so you can fill it in, and the link is always saved.

Safety: http(s) only, ports 80/443 only, DNS checked against private, loopback, link-local and metadata IP ranges on every redirect hop, 5 redirects max, 9 s timeout, 3 MB cap, HTML content types only, and 30 extractions per user per minute.

> Some stores (Amazon especially) sometimes block datacenter requests. When that happens you get "This store blocked automatic reading" and can add the details yourself. That's expected, and nothing is invented.

## Setup (about 15 minutes)

### 1. Supabase
1. Create a project at supabase.com (the free tier is fine).
2. **SQL Editor →** paste and run `supabase/migrations/20261129000000_buywise_init.sql`. It's idempotent and never drops data.
3. Install the CLI and deploy the functions:
   ```bash
   npm i -g supabase
   supabase login
   supabase link --project-ref YOUR-PROJECT-REF
   supabase functions deploy extract-product share-save exchange-rates save-key delete-account
   ```
   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically. Optionally lock CORS down:
   `supabase secrets set ALLOWED_ORIGINS=https://your-domain.com`
4. **Auth → URL Configuration:** set Site URL to your domain, and add `https://your-domain.com/**` to Redirect URLs.
5. **Auth → Providers → Google:** enable it and paste your Google OAuth client ID and secret (from Google Cloud Console; the redirect URI is shown in Supabase).

### 2. Web app
```bash
cd web
cp .env.example .env      # fill in URL + anon key (never the service-role key)
npm install
npm run dev               # http://localhost:5173
npm run build             # production PWA in dist/
```
Deploy `web/` to Vercel (`vercel.json` handles SPA routing) or any static host. Set the two `VITE_` variables in the host's environment settings.

Without the `VITE_SUPABASE_*` variables the app runs in **preview mode**: data stays in the browser and there's no automatic fetching. That's useful for UI work only.

## Sharing from other apps

| Platform | How |
|---|---|
| **Android** | Install the PWA (Chrome menu → *Install app*). BUYWISE then appears in the system Share sheet via the Web Share Target in `manifest.webmanifest`. Shared links are saved straight to the default collection with a "Saved to BUYWISE ✓" screen. |
| **iPhone / iPad** | iOS doesn't allow web apps in the Share Sheet, so BUYWISE uses an Apple **Shortcut**. In the app: Settings → Share to BUYWISE → *Create save key*, then follow the 4 steps shown there. The Shortcut POSTs the link to the `share-save` function and shows the server's real result as a notification ("Saved to BUYWISE ✓ — Added to: Inbox" or "Already in your wishlist"). You stay in Safari or the shopping app. |
| **Desktop** | Copy a link and paste it into Add product. Fetching starts as soon as you paste. |

The save key is a random 256-bit token. Only its SHA-256 hash is stored, it can only create products, and making a new one revokes the old one.

## Security model
- RLS on every user table. Ownership is `auth.uid()`, and `user_id` defaults to it server-side.
- Product inserts and updates can't point at another user's collection (checked in the policy).
- Images go in a **private** bucket under `user-images/<uid>/…` and are served as 1-hour signed URLs.
- The service-role key is used only inside edge functions.
- Duplicates: a unique index on `(user_id, normalized_url)` covers parallel-share races. URLs are normalised (tracking parameters removed, Amazon → `/dp/ASIN`, Flipkart → `pid`).
- Exchange rates are fetched server-side, cached for 6 h, and never served if older than 24 h. The app then shows "conversion unavailable" and leaves those items out of totals.
- On logout or account switch, the query cache and the service-worker data and image caches are cleared.
- Account deletion removes uploaded files, then the auth user. Rows cascade.

## Tests
```bash
cd web && npx vitest run --root ../supabase    # extraction parser, price parsing, URL normalisation (17 tests)
deno run --allow-net supabase/tests/ssrf_test.ts   # SSRF guard: all 11 internal/private targets must be "blocked"
```

## Known limits
- Price-change alerts: the schema (`price_history`, notification preferences) is ready, but there is no scheduled re-check job yet, so no price alerts are sent. None are faked.
- Retailers change their markup. If one stops extracting, add a case next to `amazon()` / `myntra()` in `supabase/functions/_shared/extract.ts`, with a fixture test.

## Deploy on Cloudflare Pages

1. Push this repo to GitHub.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
3. Settings: **Root directory** `web`, **Build command** `npm run build`, **Build output directory** `dist`, **Environment variable** `NODE_VERSION` = `20`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under *Settings → Variables* (Production and Preview). Anon key only, never the service-role key.
5. Deploy. `public/_redirects` handles single-page routing and `public/_headers` sets security and cache headers.
6. Back in Supabase:
   - **Auth → URL Configuration:** Site URL = your Pages domain; add `https://YOUR-DOMAIN/**` to Redirect URLs.
   - `supabase secrets set ALLOWED_ORIGINS=https://YOUR-DOMAIN` then redeploy the functions.

CLI alternative: `cd web && npm run build && npx wrangler pages deploy dist --project-name buywise`

## VS Code
Open the repo root. Accept the recommended extensions (Deno for `supabase/functions`, Tailwind IntelliSense). Run the web app with `cd web && npm install && npm run dev`. Install Deno to type-check functions locally: `deno check supabase/functions/*/index.ts`.



