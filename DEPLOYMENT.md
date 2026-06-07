# Deployment Guide

This covers three deployment targets: **Vercel**, **Netlify**, and a
**self-hosted VPS** (Docker + nginx). All three serve the same static SPA; the
backend is Supabase (Postgres + Auth + Edge Functions).

---

## 0. Supabase setup (required for all targets)

1. Create a project at [supabase.com](https://supabase.com).
2. Apply the schema:
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
3. Enable auth providers (Authentication → Providers):
   - **Email** (on by default).
   - **Google** — add Client ID/Secret and the redirect URL
     `https://YOUR_DOMAIN/#/dashboard`. Also add your site URL under
     Authentication → URL Configuration.
4. Deploy Edge Functions and set secrets:
   ```bash
   supabase functions deploy gemma apollo-search razorpay-order razorpay-webhook \
     stripe-checkout stripe-webhook brevo-send brevo-webhook

   supabase secrets set \
     GEMINI_API_KEY=... APOLLO_API_KEY=... \
     RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... RAZORPAY_WEBHOOK_SECRET=... \
     STRIPE_SECRET_KEY=... STRIPE_WEBHOOK_SECRET=... \
     BREVO_API_KEY=... BREVO_SENDER_EMAIL=no-reply@YOUR_DOMAIN BREVO_SENDER_NAME=AXON \
     CORS_ALLOW_ORIGIN=https://YOUR_DOMAIN
   ```
5. Configure provider webhooks to point at:
   - Razorpay: `https://<ref>.functions.supabase.co/razorpay-webhook`
   - Stripe:   `https://<ref>.functions.supabase.co/stripe-webhook`
   - Brevo:    `https://<ref>.functions.supabase.co/brevo-webhook`

You only need the integrations you actually use; each function reports "not
configured" until its secret is set.

---

## 1. Vercel

1. Import the repo in Vercel.
2. Framework preset: **Vite** (auto-detected via `vercel.json`).
3. Environment variables (Production + Preview):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SITE_URL` = your production URL
4. Deploy. SPA rewrites and security headers are already in `vercel.json`.

## 2. Netlify

1. New site from Git.
2. Build command `npm run build`, publish directory `dist` (from `netlify.toml`).
3. Set the same `VITE_*` environment variables.
4. Deploy.

---

## 3. Self-hosted VPS (Docker + nginx)

### Prerequisites
- A VPS (Ubuntu 22.04+), a domain pointed at it, Docker + Docker Compose.

### Steps

```bash
# 1. Clone
git clone https://github.com/anasshaik167/anas.git && cd anas

# 2. Configure build-time env
cp .env.example .env
# edit .env: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_SITE_URL

# 3. Build + run (serves on :8080)
docker compose build
docker compose up -d
```

### Put nginx/TLS in front (recommended)

Install a reverse proxy with HTTPS via Caddy or nginx + certbot. Example with
the host's nginx proxying to the container on `:8080`:

```nginx
server {
  listen 80;
  server_name your-domain.com;
  location / { return 301 https://$host$request_uri; }
}

server {
  listen 443 ssl http2;
  server_name your-domain.com;

  ssl_certificate     /etc/letsencrypt/live/your-domain.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

```bash
sudo certbot --nginx -d your-domain.com
```

### Updating

```bash
git pull
docker compose build
docker compose up -d
```

### Logs / health

```bash
docker compose logs -f web
docker compose ps          # healthcheck status
```

> Because `VITE_*` values are baked in at build time, you must **rebuild** the
> image after changing them.
