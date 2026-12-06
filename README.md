# TEMAN — Selangkah demi selangkah / One small step at a time

TEMAN (Malay for "companion") is a bilingual Bahasa Melayu / English AI voice companion for people
with ADHD or ADHD-like difficulties in Malaysia. It helps people start tasks, plan the day, talk
things through, and remember deadlines. **It never diagnoses and never gives medication advice.**

Built for the ATOX x TAMAPUSC Malaysia AI Hackathon (APU Kuala Lumpur, 5–6 Dec 2026), track
Community Health & Wellbeing.

## What’s in this repo

| Folder | What it is |
|---|---|
| `frontend/` | Next.js app (App Router, TypeScript, Tailwind, Motion) — deploy on **Vercel** |
| `backend/` | NestJS API (OpenRouter, Fish Audio, Neon/Prisma, reminders) — deploy on **Vercel** (separate project) |

Local-only folders (`docs/`, `brand/`, `archive/`, `voice-samples/`, `ref/`, `AGENTS.md`, `.claude/`)
are listed in `.gitignore` and are not meant for the remote deploy repo.

Bun is the only package manager (`bun install`, `bun run`, `bunx`).

## Run locally

### Backend

```bash
cd backend
cp .env.example .env   # fill keys (OpenRouter, Fish, Neon, …)
bun install
bun run dev            # http://localhost:4000/v1
```

Health: [http://localhost:4000/v1/health](http://localhost:4000/v1/health)

Is it running? The terminal prints `✔ TEMAN API RUNNING` (or `DEGRADED` / `✖ TEMAN API CRASHED` with the reason).
Open the root URL for a status page, or check from a terminal:

```bash
bun run check                                       # local, exit 0 running / 1 degraded / 2 down
bun run check https://teman-api.vercel.app          # deployed API
bun run check https://teman-api.vercel.app --watch  # re-check every 30 s
```

### Frontend

```bash
cd frontend
cp .env.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:4000/v1
bun install
bun run dev            # http://localhost:3000
```

```bash
cd frontend && bun run build && bun run lint
cd ../backend && bun run typecheck && bun test
```

## Deploy (two Vercel projects)

Use the **same Git repo** twice: one project for the web app, one for the API. Connect them with
URLs and environment variables.

| Vercel project | Root Directory | Framework | Config |
|---|---|---|---|
| TEMAN web | `frontend` | Next.js | `frontend/vercel.json` |
| TEMAN API | `backend` | NestJS | `backend/vercel.json` |

### 1. Backend (API)

1. Vercel → Add New Project → this repo → **Root Directory** = `backend`.
2. Set env vars from `backend/.env.example`, at least:
   - `CORS_ORIGIN` — frontend URL(s), comma-separated  
     e.g. `https://teman.vercel.app,https://teman-git-main-xxx.vercel.app`
   - `APP_URL` — frontend URL
   - `DATABASE_URL`, `OPENROUTER_API_KEY`, `FISH_AUDIO_API_KEY`, …
   - `CRON_SECRET` — for `GET /v1/cron/reminders` (Vercel Cron)
3. Deploy. Example API host: `https://teman-api.vercel.app`
4. Check: `GET https://teman-api.vercel.app/v1/health`
5. Once: `bun run db:push` against Neon with the same `DATABASE_URL`

### 2. Frontend (web)

1. Vercel → Add New Project → same repo → **Root Directory** = `frontend`.
2. Env:
   - `NEXT_PUBLIC_API_URL` = `https://teman-api.vercel.app/v1` ← backend URL + `/v1`
   - `NEXT_PUBLIC_FISH_AGENT_ID` = optional
3. Deploy. If the frontend URL changed, update backend `CORS_ORIGIN` / `APP_URL` and redeploy the API.

```bash
cd backend && bunx vercel --prod
cd ../frontend && bunx vercel --prod
```

Optional: `backend/Dockerfile` (Railway / Render / Fly) if you prefer not to host the API on Vercel.

## Disclosure (hackathon rule)

- **Existed before the event:** research report, branding guidelines, logo pack, agent docs (kept locally).
- **AI tools used:** Claude (planning, docs, code), plus OpenRouter / Fish Audio models used by the app.
- **Reference design:** layout and motion patterns inspired by the free Framer "Curriculum" template;
  all copy, colours, fonts and logos are TEMAN's own.
