# Media on Cloudflare R2: design

> **Status: approved by the operator and built (2026-12-25)** — see `docs/superpowers/plans/2026-12-25-media-r2.md`. Per the operator, the Cloudflare account and the `ets-media` bucket exist, the `r2.dev` public address is on, and an Object Read & Write token limited to the bucket is in `.env`. None of that has been checked from code: the manual check in "Tests and checks" is the first real test of it.

## Why

Uploads are written to `public/media/` on whichever machine received them, and that machine's path (`/media/3/x.png`) is saved in the database. Dev and prod share one database, so a row created on the laptop points at a file that exists only on the laptop. Today the operator copies files to the server by hand after each deploy. Media must not go into git.

**Goal.** Every upload lands in one Cloudflare R2 bucket and its public `https://` address is saved. Every environment then reads the same file, and nothing has to be copied.

**Non-goals (this step).**
- Per-tournament fonts and `styles.css`. That's the next step, built on this one.
- Direct browser-to-bucket uploads (presigned PUT). Uploads keep going through the app's API; revisit if large videos get slow.
- Deleting files from the bucket. *(Changed 2026-12-25 at the operator's request: deleting a row now also deletes its files, unless another row still uses them — see `lib/storage/cleanup.ts` and `docs/deployment.md` §6. Deleting a tournament and replacing a file on an edit still leave the old file.)*
- Private downloads (signed, time-limited links). Overlay graphics aren't secret and OBS can't log in, so media is public by design.

**Anti-goals.**
- An upload that silently falls back to the local disk while the bucket is configured. That would reproduce the problem.
- Rewriting a row to a bucket address whose file was never uploaded, which would break a graphic on air.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **Picked** | **Cloudflare R2**, public through its `r2.dev` address now, and through the operator's own domain once there is one | Free downloads and 10 GB of storage a month. `r2.dev` is rate-limited and Cloudflare says not to use it in production, so it serves development until a domain is attached. |
| | Amazon S3 | The same code, but downloads are billed, there's no CDN without CloudFront, and new accounts get credits that run out rather than a permanent free tier. |
| | Hetzner Object Storage | Same datacenter as the server, but no CDN and a monthly base fee. |
| | Local disk plus an rsync script | Keeps today's problem: laptop uploads still have to be pushed to the server. |

## Design

### 1. Storage (`lib/storage/index.ts`)

`putObject(key, bytes, mimeType)` keeps its signature, so callers (`lib/assets/upload.ts`, both upload routes) don't change.

- **The bucket is configured** (all five variables below are set):
  - Uploads with `PutObjectCommand` from `@aws-sdk/client-s3` (a new dependency) to `S3_ENDPOINT`, using `region: 'auto'` as R2 requires.
  - Sets `ContentType` to the file's type and `CacheControl: public, max-age=31536000, immutable`. Keys already carry a random UUID, so a key's content never changes.
  - Returns `{ url: \`${MEDIA_PUBLIC_URL}/${key}\`, sizeBytes }`, with any trailing slash trimmed from `MEDIA_PUBLIC_URL`.
- **Nothing is configured:** writes to `public/media` as now. This keeps tests and offline work running. The fallback logs a one-line warning per process.
- **Partly configured** (some variables set, others missing): throws at the first upload and names the missing variables. No silent fallback.

### 2. Environment variables

Already added by the operator to `.env`; Claude does not edit `.env`. They also go in the production server's env file.

```
S3_ENDPOINT="https://<account-id>.r2.cloudflarestorage.com"   # no bucket name at the end
S3_BUCKET="ets-media"
S3_ACCESS_KEY_ID="…"
S3_SECRET_ACCESS_KEY="…"
MEDIA_PUBLIC_URL="https://pub-….r2.dev"                         # later: https://media.<domain>
```

`docs/deployment.md` already lists the first four; `MEDIA_PUBLIC_URL` is new and gets added there. None of them may start with `NEXT_PUBLIC_`: the secret must never reach a browser.

### 3. Switching to a custom domain: `scripts/swap-media-host.ts`

*(The design first also had a mode that moved local `public/media` files into the bucket. The operator dropped it on 2026-12-25: uploads never stay on a local machine, so there is nothing to move.)*

Run with `npx tsx scripts/swap-media-host.ts <old-origin> <new-origin> [--dry-run]` once a domain is attached to the bucket. Needs `DATABASE_URL` in its environment, loaded the way the existing scripts do it.

- Rewrites the origin, in every column that holds an uploaded file's address, from `https://pub-….r2.dev` to `https://media.<domain>`, and changes nothing else. Addresses on any other host are left alone.
- The columns are `projects.logo_url`, `player_photos.url`, `team_logos.url`, `talents.photo_url`, `videos.url`, `sponsors.logo_url`, `assets.url`, `rundowns.image`, and `rundown_overlays.in_mixer`, `out_mixer`, `inner_mixer`, `background_video`, `background_image` (`lib/media/columns.ts`). A test pins the list against `db/schema.ts`, so a new URL column has to be added on purpose. `preview_img` is not one: those files live in git under `/overlays/previews/`.
- No files are touched, because the bucket is the same one. Safe to re-run. `--dry-run` only counts rows.
- Afterwards `MEDIA_PUBLIC_URL` is set to the new origin.

### 4. Bucket setup (operator, in the Cloudflare dashboard) — done, per the operator

1. Account created; **R2** enabled.
2. Bucket `ets-media`, Standard storage class (the free tier covers only Standard).
3. **Settings → Public Development URL** enabled, giving the `r2.dev` address.
4. **API token:** an Account API token with *Object Read & Write*, limited to `ets-media`.
5. **CORS:** not needed now. `<img>` and `<video>` load cross-origin without it, and media warming uses `Image()` and `<video>` elements, not `fetch()`. The fonts step will need a CORS rule for `@font-face`.
6. **Later, with a domain:** add it to Cloudflare, attach `media.<domain>` under the bucket's Custom Domains, run mode 2 above, and update `MEDIA_PUBLIC_URL`.
7. **Backup (recommended):** a scheduled `rclone sync r2:ets-media /srv/ets-media-backup` on the Hetzner server, so no single account holds the only copy.

### 5. Validation and the rest of the app

- `mediaUrl` (`db/schemas/mediaUrl.ts`) already accepts `https://` addresses. No change.
- Overlays use plain `<img>` and `<video>`, and the admin uses no `next/image`, so there's no `remotePatterns` config to add.
- Old `/media/` rows keep working on any machine that still has the files, until the script rewrites them.

## Tests and checks

**Automated (new):**
- `putObject` with the bucket configured: sends a `PutObjectCommand` (S3 client mocked) with the right `Bucket`, `Key`, `ContentType` and `CacheControl`, and returns `MEDIA_PUBLIC_URL/<key>`, even when `MEDIA_PUBLIC_URL` ends in a slash.
- `putObject` with nothing configured: writes to `public/media` (today's behaviour).
- `putObject` with partial config: throws and names the missing variables.
- `swapOrigin` moves only addresses on the old origin (and ignores trailing slashes); the script's arguments are validated.
- The media columns list covers every URL-looking column in the schema, or excludes it on purpose.

**Manual, once, after the build (this is the first real check of the account, bucket and token):** upload one image through the app, then open the returned `r2.dev` address in a browser and confirm the image loads with the right type.

## Open items for the operator

- `r2.dev` is rate-limited and not meant for production. Before a real broadcast pulls stingers from it, a domain should be attached (mode 2 makes that a one-command change).
- Whether to set up the backup in §4.7.

## Left to the builder

- Exact S3 client construction (`forcePathStyle` and similar), checked against the current `@aws-sdk/client-s3` docs.
- The report format of the migration script.
