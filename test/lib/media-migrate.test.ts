import { describe, it, expect } from 'vitest'
import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core'
import * as schema from '@/db/schema'
import {
  MEDIA_COLUMNS, NOT_UPLOADS, mimeFor, parseArgs, planMigration, swapOrigin, toPublicUrl,
} from '@/lib/media/migrate'

describe('MEDIA_COLUMNS', () => {
  // Every URL-looking text column in the schema is either migrated or on the
  // explicit exclusion list — so a new upload column cannot be forgotten.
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

describe('planMigration', () => {
  const have = (...present: string[]) => (p: string) => present.includes(p)

  it('plans an upload, keyed by the path under /media/, only for files that exist here', () => {
    const plan = planMigration(['/media/3/a.png', '/media/3/b.mp4'], have('/media/3/a.png'))
    expect(plan.upload).toEqual([{ path: '/media/3/a.png', key: '3/a.png' }])
    expect(plan.missing).toEqual(['/media/3/b.mp4'])
  })
  it('lists each path once, however many rows hold it', () => {
    const plan = planMigration(['/media/3/a.png', '/media/3/a.png'], have('/media/3/a.png'))
    expect(plan.upload).toHaveLength(1)
  })
  it('ignores values that are not local media paths (already moved, external, empty)', () => {
    const plan = planMigration(
      ['https://pub-1.r2.dev/3/a.png', 'https://cdn.example.com/x.png', '', '/overlays/previews/timer.jpg'],
      () => true,
    )
    expect(plan).toEqual({ upload: [], missing: [] })
  })
  it('never plans a path that climbs out of the media folder', () => {
    const plan = planMigration(['/media/../.env', '/media/3/../../x'], () => true)
    expect(plan.upload).toEqual([])
    expect(plan.missing).toEqual(['/media/../.env', '/media/3/../../x'])
  })
})

describe('toPublicUrl', () => {
  it('joins the public address and the key, with or without a trailing slash', () => {
    expect(toPublicUrl('https://pub-1.r2.dev', '/media/3/a.png')).toBe('https://pub-1.r2.dev/3/a.png')
    expect(toPublicUrl('https://pub-1.r2.dev/', '/media/3/a.png')).toBe('https://pub-1.r2.dev/3/a.png')
  })
})

describe('swapOrigin', () => {
  const from = 'https://pub-1.r2.dev'
  const to = 'https://media.example.com'
  it('moves an address on the old origin to the new one', () => {
    expect(swapOrigin('https://pub-1.r2.dev/3/a.png', from, to)).toBe('https://media.example.com/3/a.png')
  })
  it('leaves every other address alone', () => {
    for (const url of ['/media/3/a.png', 'https://other.dev/3/a.png', 'https://pub-1.r2.dev.evil.com/a.png']) {
      expect(swapOrigin(url, from, to)).toBe(url)
    }
  })
  it('ignores a trailing slash on either origin', () => {
    expect(swapOrigin('https://pub-1.r2.dev/a.png', `${from}/`, `${to}/`)).toBe('https://media.example.com/a.png')
  })
})

describe('mimeFor', () => {
  it('maps the upload types by extension, case-insensitively', () => {
    expect(mimeFor('/media/3/a.PNG')).toBe('image/png')
    expect(mimeFor('/media/3/a.jpeg')).toBe('image/jpeg')
    expect(mimeFor('/media/3/a.webm')).toBe('video/webm')
    expect(mimeFor('/media/3/a.mp4')).toBe('video/mp4')
  })
  it('falls back to a binary type for anything else', () => {
    expect(mimeFor('/media/3/a.xyz')).toBe('application/octet-stream')
    expect(mimeFor('/media/3/noextension')).toBe('application/octet-stream')
  })
})

describe('parseArgs', () => {
  it('no arguments: move local files', () => {
    expect(parseArgs([])).toEqual({ mode: 'move', dryRun: false })
  })
  it('--dry-run is a flag in either mode', () => {
    expect(parseArgs(['--dry-run'])).toEqual({ mode: 'move', dryRun: true })
  })
  it('--swap-host takes the old and the new origin', () => {
    expect(parseArgs(['--swap-host', 'https://a.dev', 'https://b.com', '--dry-run'])).toEqual({
      mode: 'swap', from: 'https://a.dev', to: 'https://b.com', dryRun: true,
    })
  })
  it('rejects --swap-host without both origins, and unknown flags', () => {
    expect(() => parseArgs(['--swap-host', 'https://a.dev'])).toThrow(/--swap-host/)
    expect(() => parseArgs(['--nope'])).toThrow(/--nope/)
  })
})
