import { describe, it, expect } from 'vitest'
import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core'
import * as schema from '@/db/schema'
import { MEDIA_COLUMNS, NOT_UPLOADS } from '@/lib/media/columns'

describe('MEDIA_COLUMNS', () => {
  // Every URL-looking text column in the schema is either a media column or on
  // the explicit exclusion list — so a new upload column cannot be forgotten.
  it('covers every url/image/mixer/video column in the schema, or excludes it on purpose', () => {
    const found: string[] = []
    for (const value of Object.values(schema)) {
      if (typeof value !== 'object' || value === null || !('getSQL' in value || Symbol.for('drizzle:Name') in value)) continue
      let cfg
      try { cfg = getTableConfig(value as PgTable) } catch { continue }
      for (const col of cfg.columns) {
        if (col.dataType === 'string' && /(^|_)(url|image|img|mixer|video)$/.test(col.name)) {
          found.push(`${cfg.name}.${col.name}`)
        }
      }
    }
    const known = [...MEDIA_COLUMNS, ...NOT_UPLOADS].map((c) => `${c.table}.${c.column}`)
    expect(found.sort()).toEqual(known.sort())
  })
})
