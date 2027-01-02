# Deployment

ETS deploys as a **single always-on Node server** on a **Hetzner** VPS, behind **Caddy** (TLS + reverse proxy), with Postgres (**Neon**, or self-hosted) and **object storage** for uploaded media.

> **Why an always-on server, not serverless?** The broadcast bus is **in-process pub/sub** — the `take`/`publish` route and the SSE `/air` stream must run in the **same process** to share memory. Serverless (Netlify/Vercel) splits them across invocations/instances, so published events never reach the stream, and the ~10s function cap truncates SSE. One persistent Node process is the happy path. See [preview-air.md](./preview-air.md#the-in-process-bus).

**The live site:** https://deff-titles.stream, a Hetzner CX23 in Falkenstein behind Cloudflare. On the server everything is called `dts` (Deff Titles System). It shares its Neon database (branch `live`) with development, on purpose: a migration or a delete made locally is live at once, so make a Neon backup branch first.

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

- **Hetzner Cloud**, Ubuntu 24.04 LTS, with an IPv4 address (GitHub Actions needs one). **CX33** (4 vCPU, 8 GB) is ample for a handful of operators: the app uses 100–300 MB, titles are drawn on the OBS machine and media comes from R2. CX23 (4 GB) also works. GitHub builds the app, the server never does.
- Create a non-root sudo user, add your SSH key, disable password login.
- Firewall (Hetzner Cloud Firewall or `ufw`): allow **22, 80, 443** only.
- Install **Node 24** from `nodesource` (the version CI builds with, at `/usr/bin/node`) and Caddy.

## 2. Environment variables

Keep these in `/etc/dts/dts.env` (root-owned, `chmod 600`, **never committed**) so systemd can load them:

```env
DATABASE_URL="postgresql://user:pass@ep-xxx.neon.tech/main?sslmode=require"
BETTER_AUTH_URL="https://deff-titles.stream"
BETTER_AUTH_SECRET="<32-byte hex — openssl rand -hex 32>"
# media storage (Cloudflare R2) — set ALL FIVE, or none (see §6)
S3_ENDPOINT="https://<account-id>.r2.cloudflarestorage.com"   # no bucket name at the end
S3_BUCKET="ets-media"
S3_ACCESS_KEY_ID="..."
S3_SECRET_ACCESS_KEY="..."
MEDIA_PUBLIC_URL="https://media.deff-titles.stream"
NODE_ENV="production"
```

- `BETTER_AUTH_URL` **must** match the public origin the browser sees, or login cookies are dropped.
- Use a different `BETTER_AUTH_SECRET` from dev.

## 3. Run under systemd

The server holds finished builds only: `/srv/dts/releases/<commit>`, with `/srv/dts/current` pointing at the live one. The user `dts` runs the app and receives builds; the one thing it may do as root is restart the app.

```bash
sudo useradd --create-home --shell /bin/bash dts
sudo install -d -o dts -g dts /srv/dts /srv/dts/releases
echo 'dts ALL=(root) NOPASSWD: /usr/bin/systemctl restart dts' | sudo tee /etc/sudoers.d/dts
sudo chmod 440 /etc/sudoers.d/dts && sudo visudo -c
```

`/etc/systemd/system/dts.service`:

```ini
[Unit]
Description=DTS (Deff Titles System)
After=network.target

[Service]
User=dts
WorkingDirectory=/srv/dts/current
EnvironmentFile=/etc/dts/dts.env
# loopback only; Caddy terminates TLS and proxies in
Environment=HOSTNAME=127.0.0.1 PORT=3000
# what is on air, kept across restarts (creates /var/lib/dts)
StateDirectory=dts
Environment=LIVE_STATE_FILE=/var/lib/dts/live.json
ExecStart=/usr/bin/node server.js
# open OBS streams keep the app from stopping by itself
TimeoutStopSec=3
Restart=always
RestartSec=1

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable dts   # the first Deploy starts it
journalctl -u dts -f      # follow logs
```

## 4. Reverse proxy + TLS (Caddy)

Visitors reach the site through **Cloudflare** (orange cloud, SSL mode *Full (strict)*), which absorbs floods. Caddy gets the HTTPS certificate by itself and streams SSE correctly. `/etc/caddy/Caddyfile`:

```caddyfile
{
    servers {
        # Cloudflare passes on who the visitor is; nobody else is believed.
        trusted_proxies static <every range from https://www.cloudflare.com/ips/>
        client_ip_headers Cf-Connecting-Ip
    }
}

deff-titles.stream {
    # live streams go out at once: never buffered or compressed
    @stream path */stream
    @rest not path */stream
    encode @rest zstd gzip
    reverse_proxy @stream 127.0.0.1:3000 {
        header_up X-Forwarded-For {client_ip}
        flush_interval -1
        lb_try_duration 15s        # while the app restarts, wait for it instead of failing
    }
    reverse_proxy 127.0.0.1:3000 {
        header_up X-Forwarded-For {client_ip}
        lb_try_duration 15s
    }
}
```

The critical detail is **`flush_interval -1` on the streams** (and keeping compression off them): without it OBS freezes on a "connected" but silent feed. The streams also send a **15 s heartbeat**, so Cloudflare does not close a quiet one.

`ufw` on the server lets only Cloudflare's ranges reach ports 80 and 443, so nobody can go around it; opening the site by the server's IP fails on purpose. If Cloudflare changes its ranges, update both `ufw` and the Caddyfile. To take Cloudflare out, run `ufw disable` first, then switch the DNS record to the grey cloud. Keep *Rocket Loader* and *Under Attack* mode off: OBS cannot pass a check page.

### Limits

The app limits what one address may ask of the public broadcast pages (`lib/access/limits.ts`): 600 requests a minute and 200 open streams. A stream over the limit is told to retry in 10 s, never refused with an error, because a browser does not reconnect after one. Login allows 3 tries per 10 s (better-auth, production only). All of it goes by the `X-Forwarded-For` address Caddy sets, so the app must stay bound to loopback. Cloudflare's free plan limits one upload to 100 MB.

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
- **Local disk on a Hetzner Volume (simplest)** — attach a **Volume** (durable, survives rebuilds), mount at `/srv/dts-media`, write uploads there, and serve it from Caddy:
  ```caddyfile
  handle_path /media/* {
      root * /srv/dts-media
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

# prod: from a dev machine, before pressing Deploy
DATABASE_URL="<prod url>" npm run db:migrate
```

## 8. Deploying a new version

Two GitHub workflows (`.github/workflows/`):

1. **CI** runs by itself. On a pull request: lint, tests, build. After a merge to `main` it also puts the finished build on the server, next to the running one, which is not touched.
2. **Deploy** runs only when someone presses **Actions → Deploy → Run workflow**. It switches the server to the newest commit on `main` and restarts the app: about 5 seconds, plus GitHub's own start-up.

### Set up once

1. Make a key for GitHub alone: `ssh-keygen -t ed25519 -N '' -C github-deploy -f dts_github_deploy`. Add `dts_github_deploy.pub` to `/home/dts/.ssh/authorized_keys` with `restrict ` in front of it.
2. On GitHub, **Settings → Environments → New environment** `production`; under *Deployment branches* allow only `main`. Add its secrets:

   | Secret | Value |
   |---|---|
   | `DEPLOY_HOST` | the server's IP address (not the domain: Cloudflare does not pass SSH) |
   | `DEPLOY_SSH_KEY` | the whole `dts_github_deploy` file; then delete it from your computer |
   | `DEPLOY_KNOWN_HOSTS` | the output of `ssh-keyscan -t ed25519 <IP>` |
3. **Settings → Secrets and variables → Actions → Variables**: the repository variable `DEPLOY_READY` = `true`. Until then CI only checks.

GitHub's machines have no fixed addresses, so port 22 stays open to all: keep password login off.

### During a show

- Merge the fix during play and wait for its CI run to turn green. Nothing on screen changes.
- In the timeout press **Run workflow**. OBS keeps its picture through the restart, reconnects by itself, and what was on air stays on air.
- A page keeps the code it was opened with. To see a changed **title**, refresh its OBS/vMix source; refresh the controller too. A refreshed source plays the entrance again and starts a running countdown from its full time.
- Colours, fonts and theme CSS need no deploy: save them in Data → Theme and refresh the source.
- Not during a show: migrations and package updates.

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

- **Logs:** `journalctl -u dts -f` (app) and Caddy's access log. Add **Sentry** later for error tracking.
- **Health:** point an uptime check at `/login` (fast, public); Deploy waits for it too.
- **DB backups:** Neon has PITR + branching; self-hosted → a `pg_dump` cron off-box.
- **Media backups:** object storage is already durable; a Hetzner Volume → periodic snapshot.

## Common pitfalls

- **OBS shows "connected" but the overlay never appears / never updates.** The proxy is buffering or compressing the SSE stream. Set `flush_interval -1` (Caddy) / `proxy_buffering off` (nginx) on `/api/broadcast/*` and keep compression off it.
- **Self-hosted Postgres won't connect.** The app ships the Neon **HTTP** driver — it only speaks to Neon. Stay on Neon, or switch `db/index.ts` to `node-postgres`.
- **Login redirect loop after going live.** `BETTER_AUTH_URL` doesn't match the public origin; cookies are dropped. Set it to your real `https://` domain and restart.
- **500s after a deploy.** Code expects a column the DB doesn't have — you skipped the migration. Migrate **before** restarting (§7).
- **`.env`/`dts.env` committed.** Rotate `BETTER_AUTH_SECRET` and DB credentials immediately; keep secrets out of git.
