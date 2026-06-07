# AXON Hub

AI-powered agency operations console — lead discovery, CRM, AI outreach (Gemma),
billing, and analytics. Built as a React + Vite SPA backed by **Supabase**
(PostgreSQL + Auth + Row Level Security + Edge Functions).

> All secret API keys (Gemma/Gemini, Apollo, Razorpay, Stripe, Brevo) live
> **server-side** in Supabase Edge Function secrets. The browser only ever holds
> the public Supabase URL + anon key (protected by RLS).

## Architecture

```
Browser (React SPA)
  │  supabase-js (JWT auth, RLS-scoped queries)
  ▼
Supabase
  ├── Postgres + RLS         ← all app data, org-scoped (see supabase/migrations)
  ├── Auth                   ← Google OAuth + email/password, JWT sessions
  └── Edge Functions         ← hold secrets, call external APIs
        ├── gemma            ← Gemma AI proxy (retry/timeout/usage tracking)
        ├── apollo-search    ← lead discovery + dedupe + insert
        ├── razorpay-order / razorpay-webhook
        ├── stripe-checkout / stripe-webhook
        └── brevo-send / brevo-webhook (email + open/click/delivery tracking)
```

## Local development

```bash
npm install
cp .env.example .env        # fill VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run dev
```

Without env vars set, the app falls back to a browser-entered Supabase
connection (Workspace Connect page) for quick local trials.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck + production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |

## Database

The full schema (organizations, profiles, subscriptions, leads, contacts,
campaigns, appointments, transactions, invoices, email_events, tasks,
activities, settings) plus RLS policies and triggers lives in
[`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

A signup automatically provisions an organization and an `admin` profile for the
owner (via the `handle_new_user` trigger). Every tenant row is auto-scoped to the
caller's organization by the `set_org_id` trigger and enforced by RLS.

## Authentication

- **Google OAuth** and **email/password** via Supabase Auth.
- Enable the Google provider in Supabase → Authentication → Providers and add
  your redirect URL: `https://your-domain.com/#/dashboard`.
- Routes are guarded by `ProtectedRoute`; `/admin` additionally requires the
  `admin` role.

## Edge Functions

```bash
supabase functions deploy gemma apollo-search razorpay-order razorpay-webhook \
  stripe-checkout stripe-webhook brevo-send brevo-webhook

supabase secrets set \
  GEMINI_API_KEY=... APOLLO_API_KEY=... \
  RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... RAZORPAY_WEBHOOK_SECRET=... \
  STRIPE_SECRET_KEY=... STRIPE_WEBHOOK_SECRET=... \
  BREVO_API_KEY=... BREVO_SENDER_EMAIL=... BREVO_SENDER_NAME=AXON
```

Point your Razorpay/Stripe/Brevo webhooks at the deployed function URLs
(`https://<project-ref>.functions.supabase.co/<function>`).

## Deployment

- **Vercel** — `vercel.json` (SPA rewrites + security headers).
- **Netlify** — `netlify.toml`.
- **Docker / VPS** — `Dockerfile`, `docker-compose.yml`, `nginx.conf`. See
  [DEPLOYMENT.md](DEPLOYMENT.md) for the full VPS guide.

```bash
docker compose build && docker compose up -d   # serves on :8080
```

Set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (and optionally
`VITE_SITE_URL`) as build-time variables in your platform.
