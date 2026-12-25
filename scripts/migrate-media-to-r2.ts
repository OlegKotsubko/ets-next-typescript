import { config } from 'dotenv'
import { existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sql } from 'drizzle-orm'

// Load env before importing @/db (db/index.ts reads DATABASE_URL at module load).
config({ path: ['.env.local', '.env'] })

// One-time move of locally stored media into the R2 bucket.
//
//   npx tsx scripts/migrate-media-to-r2.ts [--dry-run]
//     Uploads every public/media file that a row points at, then rewrites those
//     rows to the bucket's public address. A row whose file is NOT on this
//     machine is left alone and listed — run it again where that file lives.
//
//   npx tsx scripts/migrate-media-to-r2.ts --swap-host <old-origin> <new-origin> [--dry-run]
//     For the day a custom domain replaces the r2.dev address: rewrites the
//     origin in every media column. No files are touched.
//
// Safe to re-run. See docs/superpowers/specs/2026-12-24-media-r2-design.md.

type Row = Record<string, unknown>
const rowsOf = (res: unknown): Row[] => (Array.isArray(res) ? res : ((res as { rows?: Row[] }).rows ?? []))
const countOf = (res: unknown): number => (res as { rowCount?: number | null }).rowCount ?? 0

async function main() {
  const { MEDIA_COLUMNS, mimeFor, parseArgs, planMigration, swapOrigin, toPublicUrl } = await import('../lib/media/migrate')
  const args = parseArgs(process.argv.slice(2))
  const { db } = await import('../db')

  const ident = (c: { table: string; column: string }) => ({
    table: sql.identifier(c.table),
    column: sql.identifier(c.column),
  })

  if (args.mode === 'swap') {
    const trim = (s: string) => s.replace(/\/+$/, '')
    const oldPrefix = `${trim(args.from)}/`
    const newPrefix = `${trim(args.to)}/`
    let total = 0
    for (const c of MEDIA_COLUMNS) {
      const { table, column } = ident(c)
      if (args.dryRun) {
        const res = await db.execute(sql`select count(*)::int as n from ${table} where starts_with(${column}, ${oldPrefix})`)
        const n = Number(rowsOf(res)[0]?.n ?? 0)
        if (n) console.log(`  ${c.table}.${c.column}: ${n} row(s) would change`)
        total += n
      } else {
        const res = await db.execute(sql`
          update ${table}
          set ${column} = ${newPrefix} || substr(${column}, ${oldPrefix.length + 1})
          where starts_with(${column}, ${oldPrefix})`)
        const n = countOf(res)
        if (n) console.log(`  ${c.table}.${c.column}: ${n} row(s) changed`)
        total += n
      }
    }
    // swapOrigin is the tested rule; this guards the SQL above against drifting from it.
    if (swapOrigin(`${oldPrefix}x`, args.from, args.to) !== `${newPrefix}x`) throw new Error('origin swap rule mismatch')
    console.log(`${args.dryRun ? 'Would change' : 'Changed'} ${total} row(s) from ${trim(args.from)} to ${trim(args.to)}.`)
    return
  }

  // Move mode needs the real bucket: without it putObject would write to disk.
  const need = ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'MEDIA_PUBLIC_URL']
  const unset = need.filter((n) => !process.env[n])
  if (unset.length) throw new Error(`Set these in .env first: ${unset.join(', ')}`)
  const publicUrl = process.env.MEDIA_PUBLIC_URL!
  const { putObject } = await import('../lib/storage')

  const values: string[] = []
  for (const c of MEDIA_COLUMNS) {
    const { table, column } = ident(c)
    const res = await db.execute(sql`select distinct ${column} as v from ${table} where starts_with(${column}, '/media/')`)
    for (const r of rowsOf(res)) values.push(String(r.v))
  }

  const onDisk = (path: string) => {
    const abs = join(process.cwd(), 'public', path)
    return existsSync(abs) && statSync(abs).isFile()
  }
  const plan = planMigration(values, onDisk)
  console.log(`${plan.upload.length} file(s) to move, ${plan.missing.length} not on this machine.`)
  if (args.dryRun) {
    for (const u of plan.upload) console.log(`  would upload ${u.path} -> ${toPublicUrl(publicUrl, u.path)}`)
  }

  let failed = 0
  let rewritten = 0
  if (!args.dryRun) {
    for (const u of plan.upload) {
      try {
        const bytes = await readFile(join(process.cwd(), 'public', u.path))
        // Upload first: a row is only rewritten once its file is in the bucket.
        const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
        const stored = await putObject(u.key, body, mimeFor(u.path))
        for (const c of MEDIA_COLUMNS) {
          const { table, column } = ident(c)
          rewritten += countOf(await db.execute(sql`update ${table} set ${column} = ${stored.url} where ${column} = ${u.path}`))
        }
        console.log(`  moved ${u.path}`)
      } catch (err) {
        failed += 1
        console.error(`  FAILED ${u.path}: ${err instanceof Error ? err.message : err}`)
      }
    }
    console.log(`Uploaded ${plan.upload.length - failed} file(s), rewrote ${rewritten} row(s).`)
  }

  if (plan.missing.length) {
    console.log('Not on this machine (rows left unchanged) — run the script where these files live:')
    for (const m of plan.missing) console.log(`  ${m}`)
  }
  if (failed) process.exitCode = 1
}

void main().then(() => process.exit(process.exitCode ?? 0)).catch((err) => {
  console.error('Media migration failed:', err instanceof Error ? err.message : err)
  process.exit(1)
})
