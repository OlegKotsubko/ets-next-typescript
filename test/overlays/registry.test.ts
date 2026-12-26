import { describe, it, expect } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  listOverlays, getOverlayModel, describeModel, isDeclaredAction, getPack, getPackLogo,
} from '@/lib/overlays/catalog'
import { scanOverlayDirs, scanPackDirs, buildSources } from '@/lib/overlays/codegen'

describe('overlay registry', () => {
  it('lists overlays whose pack (category) is referenced', () => {
    expect(listOverlays(['general']).map((e) => e.model)).toContain('general-text')
    expect(listOverlays(['dota-2']).map((e) => e.model)).not.toContain('general-text')
    expect(listOverlays([])).toEqual([])
  })

  it('validates data.widget via the overlay model', () => {
    expect(getOverlayModel('general-text')!.parse({})).toEqual({ text: 'Text sample' })
    expect(getOverlayModel('nope')).toBeUndefined()
  })

  it('describes fields including can_live_update', () => {
    const f = describeModel('general-text').find((d) => d.name === 'text')!
    expect(f).toMatchObject({ input_type: 'text', can_live_update: true })
  })

  it('knows declared thread-widget actions', () => {
    expect(isDeclaredAction('general-text', 'next')).toBe(true)
    expect(isDeclaredAction('general-text', 'nope')).toBe(false)
  })

  it('committed generated files are in sync with the overlay tree', () => {
    const { catalog, components, packs } = buildSources(scanOverlayDirs(), scanPackDirs())
    expect(readFileSync('lib/overlays/catalog.generated.ts', 'utf8')).toBe(catalog)
    expect(readFileSync('lib/overlays/components.generated.ts', 'utf8')).toBe(components)
    expect(readFileSync('lib/overlays/packs.generated.ts', 'utf8')).toBe(packs)
  })
})

describe('pack config', () => {
  it('scanPackDirs lists only pack folders that have a pack.ts', () => {
    const root = mkdtempSync(join(tmpdir(), 'packs-'))
    mkdirSync(join(root, 'alpha'))
    writeFileSync(join(root, 'alpha', 'pack.ts'), 'export default {}')
    mkdirSync(join(root, 'beta'))
    writeFileSync(join(root, 'stray.txt'), '')
    expect(scanPackDirs(root)).toEqual(['alpha'])
  })

  it('buildSources emits a static import per pack config', () => {
    const { packs } = buildSources([], ['alpha'])
    expect(packs).toContain("import AlphaPack from '@/overlays/alpha/pack'")
    expect(packs).toContain("{ name: 'alpha', ...AlphaPack }")
  })

  it('getPack returns the general pack with a bucket image, undefined for an unknown pack', () => {
    expect(getPack('general')).toMatchObject({ name: 'general', title: 'General' })
    expect(getPack('general')!.imageUrl).toMatch(/^https:\/\/.+\/brand\/general\.png$/)
    expect(getPack('nope')).toBeUndefined()
  })

  it('getPackLogo is the first selected pack that has an image, else null', () => {
    const general = getPack('general')!.imageUrl
    expect(getPackLogo(['general'])).toBe(general)
    expect(getPackLogo(['mystery', 'general'])).toBe(general)
    expect(getPackLogo(['mystery'])).toBeNull()
    expect(getPackLogo([])).toBeNull()
  })
})
