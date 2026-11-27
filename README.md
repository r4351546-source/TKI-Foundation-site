# TKI official website

Next.js App Router site for Toolchain Kit Initiative. The public site is Ukrainian-first, and project statistics are fetched server-side from the GitHub REST API. News and the single-owner admin panel use PostgreSQL through Prisma.

## Local setup

1. Install Node.js LTS and PostgreSQL.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and `SITE_URL`.
3. Install and initialize the app:

```sh
npm ci
npx prisma migrate deploy
npm run admin:create
npm run dev
```

The CLI creates or updates the one admin account; there is no public registration route. Do not commit `.env`.

## Commands

- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint
- `npm run build` — Prisma client generation and production build
- `npm run db:migrate` — apply production migrations

## Deployment

See [`deploy/VOID-LINUX.md`](deploy/VOID-LINUX.md) for self-hosting on Void Linux, or [`deploy/VERCEL.md`](deploy/VERCEL.md) for Vercel Hobby setup with external PostgreSQL. The self-hosting examples do not change router or server settings automatically.

## GitHub project data

The app reads public repository metadata, commits, releases and contributors from GitHub's REST API with a 15-minute revalidation interval. Set `GITHUB_TOKEN` server-side to increase the API allowance. If the API fails, the site shows an unavailable state and Next's cached fetch data may continue to serve during its revalidation window.
