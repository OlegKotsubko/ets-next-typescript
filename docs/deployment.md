# Deployment

ETS deploys as a **single always-on Node server** on a **Hetzner** VPS, behind **Caddy** (TLS + reverse proxy), with Postgres (**Neon**, or self-hosted) and **object storage** for uploaded media.

> **Why an always-on server, not serverless?** The broadcast bus is **in-process pub/sub** — the `take`/`publish` route and the SSE `/air` stream must run in the **same process** to share memory. Serverless (Netlify/Vercel) splits them across invocations/instances, so published events never reach the stream, and the ~10s function cap truncates SSE. One persistent Node process is the happy path. See [preview-air.md](./preview-air.md#the-in-process-bus).

## Topology

```
        OBS / vMix ──HTTPS/SSE──┐
        operator browser ───────┤
                                ▼
                      ┌───────────────────┐   :443
                      │   Caddy (TLS +     │
                      │   reverse proxy)   │
                      └─────────┬─────────┘   127.0.0.1:3000
                                ▼
                      ┌───────────────────┐
                      │  Node: next start │  ← one process; in-process bus
                      │  (systemd service)│
                      └───┬───────────┬───┘
                          │           │
                   Postgres          Object storage
                (Neon / local)     (R2 / Hetzner OS)  ← images & stinger videos
```

Single instance is deliberate — the bus is single-process (see [§10](#10-single-instance-caveat)).

## 1. Provision the server

- **Hetzner Cloud**, Ubuntu 24.04 LTS. A **CPX21/CPX31** (2–4 vCPU, 4–8 GB) is a sane start; broadcast serves video, so give it headroom (and put media behind a CDN — [§6](#6-media-storage)).
- Create a non-root sudo user, add your SSH key, disable password login.
- Firewall (Hetzner Cloud Firewall or `ufw`): allow **22, 80, 443** only.
- Install **Node 20+** (`nodesource` or `nvm`), `git`, and Caddy.

## 2. Environment variables

Keep these in `/etc/ets/ets.env` (root-owned, `chmod 600`, **never committed**) so systemd can load them:

```env
DATABASE_URL="postgresql://user:pass@ep-xxx.neon.tech/main?sslmode=require"
BETTER_AUTH_URL="https://ets.your-domain.tv"
BETTER_AUTH_SECRET="<32-byte hex — openssl rand -hex 32>"
# media storage (Cloudflare R2) — set ALL FIVE, or none (see §6)
S3_ENDPOINT="https://<account-id>.r2.cloudflarestorage.com"   # no bucket name at the end
S3_BUCKET="ets-media"
S3_ACCESS_KEY_ID="..."
S3_SECRET_ACCESS_KEY="..."
MEDIA_PUBLIC_URL="https://pub-....r2.dev"                      # later: https://media.<your-domain>
NODE_ENV="production"
```

- `BETTER_AUTH_URL` **must** match the public origin the browser sees, or login cookies are dropped.
- Use a different `BETTER_AUTH_SECRET` from dev.

## 3. Build & run under systemd

```bash
sudo mkdir -p /srv/ets && sudo chown $USER /srv/ets
git clone <repo-url> /srv/ets && cd /srv/ets
npm ci
npm run build            # prebuild runs titles:generate (overlay registry)
```

`/etc/systemd/system/ets.service`:

```ini
[Unit]
Description=ETS (Next.js)
After=network.target

[Service]
Type=simple
User=ets
WorkingDirectory=/srv/ets
EnvironmentFile=/etc/ets/ets.env
# bind to loopback; Caddy terminates TLS and proxies in
ExecStart=/usr/bin/npm run start -- --hostname 127.0.0.1 --port 3000
Restart=on-failure
RestartSec=2

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now ets
journalctl -u ets -f      # follow logs
```

## 4. Reverse proxy + TLS (Caddy)

Caddy gives automatic HTTPS and streams SSE correctly. `/etc/caddy/Caddyfile`:

```caddyfile
ets.your-domain.tv {
    encode zstd gzip
    # Do NOT buffer/compress the SSE stream — OBS would freeze on a "connected" but silent feed
    @sse path /api/broadcast/*
    reverse_proxy @sse 127.0.0.1:3000 {
        flush_interval -1          # stream immediately, no buffering
    }
    reverse_proxy 127.0.0.1:3000
}
```

The critical detail is **`flush_interval -1` on `/api/broadcast/*`** (and keeping compression off it). On **nginx** the equivalents are `proxy_buffering off; proxy_cache off; gzip off;` plus `proxy_http_version 1.1;` and a long `proxy_read_timeout` on that location.

The SSE route also sends a **15s heartbeat**, which keeps any idle-timeout from closing the stream.

### Floods and limits

The app limits what one address may ask of the public broadcast pages (`lib/access/limits.ts`): 600 requests a minute and 200 open streams. A stream over the limit is told to retry in 10 s, never refused with an error, because a browser does not reconnect after one. Login allows 3 tries per 10 s (better-auth, production only). All of it goes by the `X-Forwarded-For` address Caddy adds, so the app must stay bound to loopback.

None of this stops a flood from many addresses. For that, put **Cloudflare** in front (orange cloud on the DNS record), and then:

- In the Hetzner firewall, allow 80 and 443 only from [Cloudflare's addresses](https://www.cloudflare.com/ips/); otherwise an attacker goes around it.
- Give Caddy the same list and pass on the visitor's real address. Without this every visitor looks like Cloudflare, and they share one limit:

  ```caddyfile
  {
      servers {
          trusted_proxies static <Cloudflare's ranges>
          client_ip_headers Cf-Connecting-Ip
      }
  }
  # and in both reverse_proxy blocks:
  #     header_up X-Forwarded-For {client_ip}
  ```
- Cloudflare's own limit on upload size (100 MB on the free plan) then applies too.

### Security audit

| When | What |
|---|---|
| Weekly and before a release | `npm audit --omit=dev` |
| On a branch, before merging | `/security-review` in Claude Code |
| After a deploy, against a test copy | `docker run -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://<test-site>` |

Security headers are set in `next.config.mjs` and hold for every page. The policy lets images, videos, fonts and theme CSS come from any address, but scripts only from our own server.

## 5. Database

**Recommended: keep Neon.** The Neon HTTP driver works fine from a normal server (it's just HTTPS) and you keep Neon's branching/PITR. Point `DATABASE_URL` at your Neon prod branch.

> **If you self-host Postgres** (on the box or another Hetzner server): the app uses **`@neondatabase/serverless`**, which speaks Neon's HTTP protocol — it will **not** connect to a stock Postgres. To self-host you must either switch the driver to `drizzle-orm/node-postgres` + `pg` (a small `db/index.ts` change), or run a Neon-compatible proxy. Easiest is to stay on Neon.

## 6. Media storage

The DB stores only **URLs**; the binaries (player photos, team/sponsor logos, tournament art, and the large overlay **stinger/mixer/background videos**) need a home. Two good options:

- **Object storage (recommended, and what the app does)** — a Cloudflare **R2** bucket (zero egress fees, great for videos OBS pulls). `putObject` (`lib/storage/index.ts`) uploads through the S3 API and stores the bucket's **public address** (`MEDIA_PUBLIC_URL/<key>`) in the row, so every environment that shares the database reads the same file. **All five** variables in §3 must be set: with none set, uploads go to `public/media` on that machine only (tests, offline work); with only some set, the upload **fails** and names the missing ones, rather than quietly saving a local path.
  - **`r2.dev` vs a custom domain.** A bucket's *Public Development URL* (`https://pub-….r2.dev`) works without a domain but is rate-limited and not for production. With a domain on Cloudflare, attach `media.<your-domain>` to the bucket, then run `npx tsx scripts/swap-media-host.ts https://pub-….r2.dev https://media.<your-domain> [--dry-run]` to rewrite every saved address to it (no files move; it is safe to re-run), and set `MEDIA_PUBLIC_URL` to the new origin.
  - **No local files.** Uploads always go to the bucket, so there is nothing to move. A row saved before R2 may hold a local `/media/…` path that works only on the machine that has the file; re-upload such a file through the app.
  - **Deleting.** Deleting an asset, video, sponsor, talent, rundown, placed overlay, team or player, or a user with their rundowns, also deletes its files from the bucket (`lib/storage/cleanup.ts`), **unless another row still uses the same address** (a library video picked as an overlay's mixer stays until its last user goes). Only files in the tournament's own folder of the bucket (`<project id>/…`) are ever deleted, so a row holding another tournament's or a shared file's address cannot take that file with it. A failed file delete is logged (`[storage] could not delete …`) and never fails the request. **Not covered:** deleting a whole tournament, and replacing a file on an edit, leave the old file behind. A deleted file is gone for good (no versioning), and dev and prod share the bucket.
  - **Shared `assets/` folder.** The header's **File Management** button (`components/admin/files/FileManagerDialog.tsx`, `POST /api/files`) uploads into the bucket's global `assets/` folder (`assets/<uuid>-<name>`) and offers each file's public address to copy. It lists nothing and deletes nothing; remove files by hand in the bucket. They are in no table, so `lib/storage/cleanup.ts` never touches them.
  - **Safety.** The API token should be *Object Read & Write* limited to this one bucket. Downloads are public by design (OBS cannot log in), so keep nothing private in it. Put a budget alert under Cloudflare Billing → Billable Usage; R2 has no hard spending cap. Keep a backup copy (e.g. `rclone sync` to the server).
- **Hetzner Object Storage** — S3-compatible too, in the same datacenter, but with no CDN. It would work with the same code (different endpoint and public address).
- **Local disk on a Hetzner Volume (simplest)** — attach a **Volume** (durable, survives rebuilds), mount at `/srv/ets-media`, write uploads there, and serve it from Caddy:
  ```caddyfile
  handle_path /media/* {
      root * /srv/ets-media
      file_server
      header Cache-Control "public, max-age=31536000, immutable"
  }
  ```
  Works because the server is persistent (unlike serverless FS). Single-instance only; back it up.

Either way: the `/air` and `/preview` pages (loaded by OBS) fetch these URLs, so media must be **publicly readable**, and if it's on a different origin than the app, set **CORS** (`Access-Control-Allow-Origin`). Put a **CDN** in front of the videos if OBS runs remotely — a large stinger pulled live over a slow link stutters on air.

## 7. Migrations

Migrations are **never** part of the build. Run them out-of-band against the prod `DATABASE_URL`, **before** restarting into code that needs the new schema (expand-and-contract: the migration stays backward-compatible with the running old code).

```bash
# dev: edit db/schema.ts, then
npm run db:generate
DATABASE_URL="<dev url>" npm run db:migrate
git add db/schema.ts db/migrations && git commit -m "db: <change>"

# prod: from a dev machine or CI (or on the server before restart)
DATABASE_URL="<prod url>" npm run db:migrate
```

CI example (gate on schema changes to `main`):

```yaml
# .github/workflows/migrate-prod.yml
name: Migrate production database
on:
  push: { branches: [main], paths: ['db/migrations/**', 'db/schema.ts'] }
jobs:
  migrate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run db:migrate
        env: { DATABASE_URL: ${{ secrets.PROD_DATABASE_URL }} }
```

## 8. Deploying a new version

A minimal `deploy.sh` on the server (trigger it over SSH from CI, or a git webhook):

```bash
cd /srv/ets
git pull --ff-only
npm ci
npm run build            # titles:generate + next build
# apply any pending migration here if the schema changed (see §7)
sudo systemctl restart ets
```

`systemctl restart` is a ~1–2s blip; OBS/operator SSE clients auto-reconnect and re-hydrate from the snapshot, so it's seamless **between** shows. Don't redeploy mid-broadcast. True zero-downtime would need two processes + a Caddy swap, but that reintroduces the split-process bus problem during the swap — not worth it for a single-operator tool.

## 9. Local development

Local dev is unchanged and needs no server. `.env.local` (git-ignored):

```env
DATABASE_URL="postgresql://...@ep-dev-xxx.neon.tech/main?sslmode=require"
BETTER_AUTH_SECRET="<dev secret>"
BETTER_AUTH_URL="http://localhost:3000"
```

Run `npm run dev` (one process → the bus works exactly as in prod).

## 10. Single-instance caveat

One Node process = the in-process bus works. **Do not run two app servers behind a load balancer** — a `take` on server A won't reach an OBS source connected to server B. Horizontal scaling would require a cross-instance broker (**Redis pub/sub** or **Postgres `LISTEN/NOTIFY`**) that both the publisher and the SSE route talk to instead of process memory. Out of scope for a single-operator setup; revisit only if you must scale out. See [preview-air.md](./preview-air.md#caveat-single-server-pubsub).

## 11. Observability & backups

- **Logs:** `journalctl -u ets -f` (app) and Caddy's access log. Add **Sentry** later for error tracking.
- **Health:** point an uptime check at `/login` (fast, public) or add a lightweight `/api/health` route.
- **DB backups:** Neon has PITR + branching; self-hosted → a `pg_dump` cron off-box.
- **Media backups:** object storage is already durable; a Hetzner Volume → periodic snapshot.

## Common pitfalls

- **OBS shows "connected" but the overlay never appears / never updates.** The proxy is buffering or compressing the SSE stream. Set `flush_interval -1` (Caddy) / `proxy_buffering off` (nginx) on `/api/broadcast/*` and keep compression off it.
- **Self-hosted Postgres won't connect.** The app ships the Neon **HTTP** driver — it only speaks to Neon. Stay on Neon, or switch `db/index.ts` to `node-postgres`.
- **Login redirect loop after going live.** `BETTER_AUTH_URL` doesn't match the public origin; cookies are dropped. Set it to your real `https://` domain and restart.
- **500s after a deploy.** Code expects a column the DB doesn't have — you skipped the migration. Migrate **before** restarting (§7).
- **`.env`/`ets.env` committed.** Rotate `BETTER_AUTH_SECRET` and DB credentials immediately; keep secrets out of git.
