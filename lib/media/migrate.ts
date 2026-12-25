// Planning for scripts/migrate-media-to-r2.ts — pure functions, no I/O, so the
// rules (what moves, what is reported, what is left alone) are testable.

type Column = { table: string; column: string }

// Every column an upload fills (SQL names). Pinned by a test against
// db/schema.ts: a new URL-looking column must be added here or to NOT_UPLOADS.
export const MEDIA_COLUMNS: Column[] = [
  { table: 'projects', column: 'logo_url' },
  { table: 'player_photos', column: 'url' },
  { table: 'team_logos', column: 'url' },
  { table: 'talents', column: 'photo_url' },
  { table: 'videos', column: 'url' },
  { table: 'sponsors', column: 'logo_url' },
  { table: 'assets', column: 'url' },
  { table: 'rundowns', column: 'image' },
  { table: 'rundown_overlays', column: 'in_mixer' },
  { table: 'rundown_overlays', column: 'out_mixer' },
  { table: 'rundown_overlays', column: 'inner_mixer' },
  { table: 'rundown_overlays', column: 'background_video' },
  { table: 'rundown_overlays', column: 'background_image' },
]

// URL-looking columns that uploads never fill.
export const NOT_UPLOADS: Column[] = [
  { table: 'users', column: 'image' }, // the sign-in provider's avatar
  { table: 'rundown_overlays', column: 'preview_img' }, // shipped in git under /overlays/previews/
]

const PREFIX = '/media/'

const trimSlash = (s: string) => s.replace(/\/+$/, '')

export type MigrationPlan = {
  /** Files present on this machine: upload `path` to the bucket under `key`. */
  upload: { path: string; key: string }[]
  /** Local media paths whose file is not on this machine; their rows stay as they are. */
  missing: string[]
}

export function planMigration(values: string[], fileExists: (path: string) => boolean): MigrationPlan {
  const plan: MigrationPlan = { upload: [], missing: [] }
  for (const path of new Set(values)) {
    if (!path.startsWith(PREFIX)) continue // already moved, external, or empty
    const key = path.slice(PREFIX.length)
    // A saved path comes from our own uploads, but it is read back from the
    // database: never let one climb out of public/media.
    const safe = key.length > 0 && !key.split('/').includes('..') && !key.includes('\\')
    if (safe && fileExists(path)) plan.upload.push({ path, key })
    else plan.missing.push(path)
  }
  return plan
}

/** `/media/3/a.png` → `<base>/3/a.png`. */
export function toPublicUrl(base: string, path: string): string {
  return `${trimSlash(base)}/${path.slice(PREFIX.length)}`
}

/** Moves an address on `from` to `to`; any other address is returned unchanged. */
export function swapOrigin(url: string, from: string, to: string): string {
  const old = `${trimSlash(from)}/`
  return url.startsWith(old) ? `${trimSlash(to)}/${url.slice(old.length)}` : url
}

const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
}

/** Content type from the file extension, for files whose original type was not kept. */
export function mimeFor(path: string): string {
  const dot = path.lastIndexOf('.')
  const ext = dot === -1 ? '' : path.slice(dot + 1).toLowerCase()
  return MIME[ext] ?? 'application/octet-stream'
}

export type Args =
  | { mode: 'move'; dryRun: boolean }
  | { mode: 'swap'; from: string; to: string; dryRun: boolean }

export function parseArgs(argv: string[]): Args {
  const dryRun = argv.includes('--dry-run')
  const rest = argv.filter((a) => a !== '--dry-run')
  if (rest.length === 0) return { mode: 'move', dryRun }
  if (rest[0] === '--swap-host') {
    const [, from, to, ...extra] = rest
    if (!from || !to || extra.length) throw new Error('--swap-host needs exactly two origins: --swap-host <old> <new>')
    return { mode: 'swap', from, to, dryRun }
  }
  throw new Error(`Unknown argument: ${rest[0]}`)
}
