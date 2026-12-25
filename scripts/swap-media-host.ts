import { config } from 'dotenv'
import { sql } from 'drizzle-orm'

// Load env before importing @/db (db/index.ts reads DATABASE_URL at module load).
config({ path: ['.env.local', '.env'] })

// For the day a custom domain replaces the r2.dev address: rewrites the origin
// of every saved media address, in every media column. No files are touched —
// the bucket is the same one. Afterwards set MEDIA_PUBLIC_URL to the new origin.
//
//   npx tsx scripts/swap-media-host.ts <old-origin> <new-origin> [--dry-run]
//   e.g. https://pub-….r2.dev  https://media.example.com
//
// Safe to re-run. See docs/deployment.md §6.

type Row = Record<string, unknown>
const rowsOf = (res: unknown): Row[] => (Array.isArray(res) ? res : ((res as { rows?: Row[] }).rows ?? []))
const countOf = (res: unknown): number => (res as { rowCount?: number | null }).rowCount ?? 0

async function main() {
  const { MEDIA_COLUMNS } = await import('../lib/media/columns')
  const { parseSwapArgs, swapOrigin } = await import('../lib/media/swap-host')
  const args = parseSwapArgs(process.argv.slice(2))
  const { db } = await import('../db')

  const trim = (s: string) => s.replace(/\/+$/, '')
  const oldPrefix = `${trim(args.from)}/`
  const newPrefix = `${trim(args.to)}/`
  // swapOrigin is the tested rule; this guards the SQL below against drifting from it.
  if (swapOrigin(`${oldPrefix}x`, args.from, args.to) !== `${newPrefix}x`) throw new Error('origin swap rule mismatch')

  let total = 0
  for (const c of MEDIA_COLUMNS) {
    const table = sql.identifier(c.table)
    const column = sql.identifier(c.column)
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
  console.log(`${args.dryRun ? 'Would change' : 'Changed'} ${total} row(s) from ${trim(args.from)} to ${trim(args.to)}.`)
}

void main().then(() => process.exit(0)).catch((err) => {
  console.error('Media host swap failed:', err instanceof Error ? err.message : err)
  process.exit(1)
})
