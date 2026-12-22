# NutriLens — photo calorie tracker

Log meals from a photo, get instant calorie/macro estimates, track daily intake
against a maintenance-and-goal plan calculated from your profile. No signup or
login: your diary and profile are tied to your browser. Installable on iPhone
and Android as a home-screen app (PWA).

## What it does

- **Photo logging** — a Food-101 image classifier suggests the dish, calories
  and macros are estimated for a typical serving; everything is editable before
  you save.
- **Name/ingredient logging** — type "2 eggs on sourdough toast" or
  "chicken, rice, cheese" and the numbers are worked out for you.
- **Profile & goal maths** — Mifflin-St Jeor BMR → maintenance (activity
  factor) → deficit or surplus at 7,700 kcal per kg of body weight.
- **Indian cuisine** — tiffin, mains, street food, sweets and drinks are all in
  the estimator.
- **Dashboard, history, goals** — daily ring, macro bars, per-day history,
  goal history.

## Run locally

```bash
cp .env.example .env      # then edit DATABASE_URL
npm ci
npx drizzle-kit push      # create tables
npm run dev
```

Requires Node 22+ and any PostgreSQL database.

## Deploy

Only you can do these steps — never share passwords, tokens or API keys with
anyone (including an AI assistant). Nothing below needs a secret from me: the
repo is already configured to deploy from your `DATABASE_URL` alone.

### Option A — Render (web service + managed database, simplest)

1. Push this repository to your GitHub account.
2. On <https://dashboard.render.com> choose **New → Blueprint** and pick the
   repository. `render.yaml` is detected automatically and creates:
   - a free PostgreSQL database,
   - a Node web service wired to its `DATABASE_URL`,
   - `/api/health` as the health check.
3. Click **Apply**. Build runs `npm ci && npm run build && npx drizzle-kit push`
   so tables are created on first deploy.
4. Open the generated URL on your iPhone in Safari → Share → **Add to Home
   Screen**.

### Option B — Vercel + a managed Postgres

1. Create a database (Neon, Supabase or Vercel Postgres) and copy its
   connection string.
2. On Vercel: **Add New → Project** → import the repository.
3. Add the environment variable `DATABASE_URL` (Production + Preview).
4. Deploy. Then run the schema once from your machine against that database:

   ```bash
   DATABASE_URL="<your connection string>" npx drizzle-kit push
   ```

   Use the pooled connection string on serverless platforms.

### Option C — Docker anywhere (Render, Railway, Fly.io, a VPS)

```bash
docker build -t nutrilens .
docker run -p 3000:3000 -e DATABASE_URL="postgres://..." nutrilens
```

The image is Debian-based because `sharp` and `onnxruntime-node` need glibc,
and it ships `food.onnx` plus a `/api/health` health check.

## Notes on accuracy

Nutrition values are estimates for a typical serving, not measurements. Check
the suggested dish and serving size before saving. Nothing here is medical or
dietetic advice.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · Drizzle ORM · PostgreSQL ·
onnxruntime-node · sharp
