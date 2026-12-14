# Deployment

These files **prepare** a deployment. Nothing here has been deployed, and no hosting account, domain or secret is involved.

## What you get

| File | Purpose |
| --- | --- |
| `Dockerfile` | One image: API server + the built web app (served by the server, with a strict CSP). Runs as the unprivileged `node` user. |
| `docker-compose.yml` | App + Caddy reverse proxy with automatic HTTPS. The app has no public port. |
| `Caddyfile` | TLS termination and proxying to the app. |
| `.env.production.example` | Template for `.env.production` (git-ignored). No real values. |
| `.github/workflows/ci.yml` | Typecheck, tests and builds on push/PR. Never deploys, uses no secrets. |
| `server/src/cli/backup.ts` | Consistent online SQLite backup with rotation (`npm run backup`). |

## Verification status (be honest about this)

- Verified locally: server typecheck + 83 server tests (config validation, static serving, SPA fallback, CSP, path traversal, caching); server compiled with `npm run build` and run in `NODE_ENV=production` serving the built web app; page loaded in headless Chromium with **no CSP violations**; deep links load; `/api/health` OK.
- **Not verified: the Docker image build, `docker compose up`, Caddy/TLS, and the CI workflow.** No Docker daemon was running on the development machine and nothing has run on GitHub Actions. Expect to fix small things the first time you build.

## Environment variables (server)

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | — | — | `production` in the image. Enables Secure cookies and strict config checks. |
| `ALLOWED_ORIGINS` | **yes in production** | dev origins | Comma-separated `https://` origins, no path. The server refuses to start otherwise. |
| `TRUST_PROXY` | — | `false` | `true` only behind a proxy you control (compose sets it), so rate limits use the real client IP. |
| `HOST` / `PORT` | — | `127.0.0.1` / `8787` | The image sets `0.0.0.0` / `8787`. |
| `DATABASE_PATH` | — | `data/elego.db` | Image: `/data/elego.db` (the `elego-data` volume). |
| `STATIC_DIR` | — | unset | Built web app to serve. Image: `/srv/web`. |
| `BACKUP_DIR` / `BACKUP_KEEP` | — | `data/backups` / `14` | Used by `npm run backup`. |

No secret is required by the server today. When SMS or payments are added, their keys must come from environment variables / a secrets manager, never from the repo or the web bundle.

## First deploy (single host)

1. Point a DNS `A` record for your domain at the server. Open ports 80 and 443.
2. `cp .env.production.example .env.production` and fill in `ELEGO_DOMAIN`, `ALLOWED_ORIGINS`, `ACME_EMAIL`.
3. `docker compose --env-file .env.production up -d --build`
4. Check: `curl https://YOUR_DOMAIN/api/health` → `{"ok":true}`.
5. Create the first driver (drivers are never self-registered):
   `docker compose exec -e DRIVER_PASSWORD='choose-a-strong-one' app node dist/cli/create-driver.js "Full Name" 0712345678`. Use a one-time password and have the driver change it.

## Fly.io (single container: API + web)

`fly.toml` runs the same image on one Fly machine with a persistent volume. Fly provides HTTPS, so Caddy is not used. Nothing has been deployed; these steps are for you to run with your own Fly account.

1. Install `flyctl` and sign in: `fly auth login`.
2. Edit `fly.toml`: set `app` to a unique name and `ALLOWED_ORIGINS` to `https://<that-name>.fly.dev` (or your custom domain, once added).
3. `fly apps create <that-name>` then `fly volumes create elego_data --size 1 --region jnb`.
4. `fly deploy`. Keep exactly one machine (`fly scale count 1`); do not add more.
5. Check `https://<that-name>.fly.dev/api/health`.
6. Create the driver with a strong one-time password you choose (never reuse the dev passwords):
   `fly ssh console -C "env DRIVER_PASSWORD=<strong-password> node dist/cli/create-driver.js 'Full Name' 0712345678"`
7. Passengers register themselves in the app. Backups: `fly ssh console -C "node dist/cli/backup.js"`, then download them off the volume; also consider `fly volumes snapshots`.

Notes: the image entrypoint runs briefly as root to fix volume ownership, then runs the server as the `node` user. The local development accounts do not exist there and must not be recreated with their dev passwords.

## Backups and restore

- Backup: `docker compose exec app node dist/cli/backup.js` (writes to `/data/backups`, keeps the newest `BACKUP_KEEP`). Schedule it daily with host cron, and **copy backups off the host**.
- Restore: stop the app, replace `/data/elego.db` with a backup file, start the app. Test a restore before you need one.
- A backup taken before an account deletion still contains that person's data until it rotates out. State your retention period in the privacy notice.

## Update / rollback

- Update: `git pull && docker compose --env-file .env.production up -d --build`. Take a backup first.
- Rollback: check out the previous commit and rebuild. The schema is created idempotently; there are no destructive migrations yet. Restore the pre-update backup if data was affected.

## Security checklist before real users

- [ ] HTTPS working; `ALLOWED_ORIGINS` is exactly your public origin.
- [ ] Production web build made **without** `VITE_PREVIEW_ROLE` (the Dockerfile does not set it).
- [ ] Host firewall allows only 80/443 (and SSH from your IP). The app port is not published.
- [ ] Off-host, tested backups; disk encryption on the host (the database is not encrypted at rest).
- [ ] Privacy notice and terms reviewed (Kenya Data Protection Act 2019); see KNOWN_ISSUES.md.
- [ ] Logs reviewed: request logs redact cookies/authorization, but check what your host adds.

## Not production-ready yet

- No SMS provider: OTP and password reset are not live. No payments or fares (pricing undecided; M-Pesa needs Daraja credentials).
- Rate limiting is in memory: **run exactly one instance** (also because SQLite is single-node). Scaling out needs a shared store and a different database.
- Native Android/iOS apps have never been built. Cookie auth from a `capacitor://` origin will not work cross-site; native clients need a token or same-origin approach first.
- No monitoring/alerting, no CDN, no staging environment.
