import { config } from 'dotenv'
import { describeModel, getOverlayModel } from '../lib/overlays/catalog'
import { splitSeconds } from '../lib/overlays/useCountdown'

// Load env before importing ../db (db/index.ts reads DATABASE_URL at module load).
config({ path: ['.env.local', '.env'] })

// One-off data backfill: timer overlays authored before the widget took
// hours/minutes/seconds stored a flat `duration` in seconds. Fold it into the
// new fields and drop the stale key. Schema is untouched — this is JSONB inside
// rundown_overlays.data.widget, so it is NOT a db:migrate migration.
//
//   npx tsx scripts/migrate-timer-duration.ts          # dry run (default)
//   npx tsx scripts/migrate-timer-duration.ts --apply  # write

type Widget = Record<string, unknown>

const TIMER_FIELDS = ['hours', 'minutes', 'seconds']

// Returns the rewritten widget, or null when the row needs no change. Values the
// operator has already authored win — a row that carries both keys only loses
// the stale `duration`.
export function backfillWidget(model: string, widget: Widget): Widget | null {
  if (!('duration' in widget)) return null
  const names = describeModel(model).map((f) => f.name)
  if (!TIMER_FIELDS.every((f) => names.includes(f))) return null

  const { duration, ...rest } = widget
  const alreadyAuthored = TIMER_FIELDS.some((f) => rest[f] !== undefined)
  return alreadyAuthored ? rest : { ...rest, ...splitSeconds(duration) }
}

async function main() {
  const apply = process.argv.includes('--apply')
  const { db } = await import('../db')
  const { rundownOverlays } = await import('../db/schema')
  const { eq } = await import('drizzle-orm')

  const rows = await db.select().from(rundownOverlays)
  let changed = 0
  let invalid = 0

  for (const row of rows) {
    const next = backfillWidget(row.model, row.data?.widget ?? {})
    if (!next) continue

    // Refuse to write anything the overlay's own model would reject.
    const parsed = getOverlayModel(row.model)?.safeParse(next)
    if (parsed && !parsed.success) {
      invalid += 1
      console.error(`  #${row.id} ${row.model}: SKIPPED — ${parsed.error.issues.map((i) => i.message).join('; ')}`)
      continue
    }

    changed += 1
    console.log(`  #${row.id} ${row.model} "${row.widgetName}": ${JSON.stringify(row.data.widget)} → ${JSON.stringify(next)}`)
    if (apply) {
      await db.update(rundownOverlays)
        .set({ data: { ...row.data, widget: next }, updatedAt: new Date() })
        .where(eq(rundownOverlays.id, row.id))
    }
  }

  console.log(`\nScanned ${rows.length} overlays — ${changed} to migrate, ${invalid} skipped as invalid.`)
  if (!apply && changed > 0) console.log('Dry run. Re-run with --apply to write.')
}

// Guarded so the pure helper above can be imported by tests without running.
if (process.argv[1]?.includes('migrate-timer-duration')) {
  void main().then(() => process.exit(0)).catch((err) => {
    console.error('Backfill failed:', err instanceof Error ? err.message : err)
    process.exit(1)
  })
}
