# Sunbeam Art House website

New site for Sunbeam Art House: promote camps and events, take registrations and payments directly.

This is the **first demo**. It runs on Cloudflare Workers with a D1 database, with Stripe checkout and Resend email ready to switch on.

## What works today

- Public pages: Home, Camps & Events (with filters), Art Parties, About, Contact
- Step-by-step registration (camper, parent and pickup, waiver, review) with sibling discount and an SMS opt-in checkbox
- Contact and party request forms
- Admin at `/admin`: add and edit camps, registrations roster with refund, request inbox, reminders overview

## Turning on payments and email

Each piece is off until its setting exists, so the site is safe to deploy first. Set secrets with `npx wrangler secret put NAME` (or in the dashboard under Worker > Settings > Variables and Secrets); plain values go in `wrangler.jsonc` `vars`.

| Setting | What it does |
| --- | --- |
| `STRIPE_SECRET_KEY` (secret) | Turns on Stripe Checkout. Use the `sk_test_...` key first. Without it, production registration is **closed** (it says "online registration isn't open yet") rather than giving away free seats. Branch previews and local dev use a no-card demo checkout instead. |
| `STRIPE_WEBHOOK_SECRET` (secret) | Stripe dashboard > Developers > Webhooks > add endpoint `https://<site>/api/stripe/webhook`, events `checkout.session.completed` and `checkout.session.expired`; paste its signing secret. Without it, nobody can be marked paid. |
| `RESEND_API_KEY` (secret), `EMAIL_FROM` | Turns on confirmation and reminder emails. `EMAIL_FROM` like `Sunbeam Art House <hello@yourdomain>` must be on a domain verified in Resend. |
| `OWNER_EMAIL`, `EMAIL_REPLY_TO` | Optional: where new-registration and new-message alerts go, and where family replies go. |
| `SITE_URL` | Optional: the public address (e.g. `https://sunbeamart.com`), used for Stripe return links and share tags. |

How it works: a family fills in the wizard, a pending registration holds their seats for 30 minutes, and they pay on Stripe's page. Stripe's webhook marks the registration paid and sends the confirmation. An hourly job (`src/worker.ts`) frees expired holds and sends the "what to bring", "day before" and "thank you" emails for camps that have a first and last day set. The wording of each email is edited in Admin > Reminders. Refunds in the admin refund the card through Stripe first.

Forms have a hidden honeypot field plus limits (3 messages per email and 30 per hour for the whole site, 4 open checkouts per email per hour).

## Still to do

- Real prices, ages, founder bio, waiver text and the other `[PLACEHOLDERS]` (edit camps in the admin; page text is in `src/app`).
- R2 photo uploads in the admin (R2 must first be enabled in the Cloudflare dashboard).
- Custom domain.

## Run it locally

```bash
npm install
npm run db:migrate:local   # creates the local D1 database from migrations/
npm run preview            # builds for Workers and runs it in workerd at http://localhost:8787
```

`npm run dev` also works for quick UI edits (D1 is available through the Cloudflare dev bindings).

### Admin sign-in

`/admin` picks its sign-in from the Worker's settings (`src/lib/auth.ts`):

| Where | How you sign in |
| --- | --- |
| Production | **Cloudflare Access**: Access's own sign-in screen (your Cloudflare account, or an email code if the One-time PIN login method is added). Needs `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` in `wrangler.jsonc`. Every admin request's Access token is verified in the app, and `ADMIN_EMAILS` (optional, comma-separated) narrows it further. |
| Production, fallback | An `ADMIN_PASSWORD` Worker secret, if Access isn't set up. With neither, admin is locked. |
| Branch previews, `npm run dev` | Demo password `sunbeam-demo` (previews set `DEMO_ADMIN=1`; for `npm run preview` put it in `.dev.vars`). |

Setting up Access (once): Zero Trust > Access > Applications > Add an application > Self-hosted. Domain `sunbeam-arthouse.alex-blanton.workers.dev`, path `admin`. Add an Allow policy for your email, leave "Accept all available identity providers" on. Then copy the team domain (Zero Trust > Settings) and the app's Application Audience (AUD) Tag into `wrangler.jsonc` `vars`.

`npm test` checks the Access token verification.

## Deploy to Cloudflare

The Worker is `sunbeam-arthouse` (connected to this repo through Workers Builds) and the database is `sunbeam-db` (both in `wrangler.jsonc`). The live database already has the schema and starting events applied.

```bash
npx wrangler login
npm run deploy             # build + upload; preview URL is sunbeam-arthouse.<account>.workers.dev
npm run db:migrate         # run this once for 0003_reminders.sql; afterwards only when a new file is added under migrations/ (production database)
npm run db:migrate:preview # same, for the preview database (sunbeam-db-preview) used by PR branch previews
```

Changing `wrangler.jsonc` bindings: rerun `npm run cf-typegen`.

## Stack

Next.js 15 (App Router, server actions) on Cloudflare Workers via OpenNext, D1 (SQLite), plain CSS. Full plan: the "Cloudflare Build Plan" doc in the project.
