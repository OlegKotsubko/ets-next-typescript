import { describe, it, expect } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  listOverlays, getOverlayModel, describeModel, isDeclaredAction, getPack, getPackLogo,
} from '@/lib/overlays/catalog'
import { getOverlayRender } from '@/lib/overlays/render'
import { scanOverlayDirs, scanPackDirs, buildSources, findPackLogo } from '@/lib/overlays/codegen'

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
    expect(isDeclaredAction('general-opening-timer', 'start')).toBe(true)
    expect(isDeclaredAction('general-text', 'next')).toBe(false)
  })

  it('committed generated files are in sync with the overlay tree', () => {
    const { catalog, components, packs } = buildSources(scanOverlayDirs(), scanPackDirs())
    expect(readFileSync('lib/overlays/catalog.generated.ts', 'utf8')).toBe(catalog)
    expect(readFileSync('lib/overlays/components.generated.ts', 'utf8')).toBe(components)
    expect(readFileSync('lib/overlays/packs.generated.ts', 'utf8')).toBe(packs)
  })
})

describe('default exit animation', () => {
  it('codegen leaves animationOut out for a title without the file', () => {
    const root = mkdtempSync(join(tmpdir(), 'titles-'))
    for (const t of ['Plain', 'Own']) {
      mkdirSync(join(root, 'p', t), { recursive: true })
      writeFileSync(join(root, 'p', t, 'settings.ts'), '')
    }
    writeFileSync(join(root, 'p', 'Own', 'animationOut.ts'), '')
    const { components } = buildSources(scanOverlayDirs(root))
    expect(components).toContain("import POwnAnimationOut from '@/overlays/p/Own/animationOut'")
    expect(components).not.toContain('PPlainAnimationOut')
    expect(components).toMatch(/template: 'Plain'.*animationOut: null \}/)
  })

  it('such a title fades out in 0.3 s', () => {
    const root = document.createElement('div')
    const tl = getOverlayRender('general-roster')!.animationOut(root) as unknown as {
      duration: () => number; progress: (p: number) => unknown
    }
    expect(tl.duration()).toBeCloseTo(0.3, 5)
    tl.progress(1)
    expect(root.style.opacity).toBe('0')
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

  it('buildSources emits a static import per pack config, with its logo from public/', () => {
    const pub = mkdtempSync(join(tmpdir(), 'pub-'))
    mkdirSync(join(pub, 'overlays', 'alpha'), { recursive: true })
    writeFileSync(join(pub, 'overlays', 'alpha', 'logo.webm'), '')
    const { packs } = buildSources([], ['alpha', 'beta'], pub)
    expect(packs).toContain("import AlphaPack from '@/overlays/alpha/pack'")
    expect(packs).toContain("{ name: 'alpha', ...AlphaPack, logoUrl: '/overlays/alpha/logo.webm', logoKind: 'video' as const }")
    expect(packs).toContain("{ name: 'beta', ...BetaPack, logoUrl: null, logoKind: 'image' as const }")
  })

  it('findPackLogo prefers png over jpeg and finds nothing for a pack without a file', () => {
    const pub = mkdtempSync(join(tmpdir(), 'pub-'))
    mkdirSync(join(pub, 'overlays', 'a'), { recursive: true })
    writeFileSync(join(pub, 'overlays', 'a', 'logo.jpeg'), '')
    expect(findPackLogo('a', pub)).toEqual({ logoUrl: '/overlays/a/logo.jpeg', logoKind: 'image' })
    writeFileSync(join(pub, 'overlays', 'a', 'logo.png'), '')
    expect(findPackLogo('a', pub).logoUrl).toBe('/overlays/a/logo.png')
    expect(findPackLogo('b', pub)).toEqual({ logoUrl: null, logoKind: 'image' })
  })

  it('getPack returns the general pack, undefined for an unknown pack', () => {
    expect(getPack('general')).toMatchObject({ name: 'general', title: 'General' })
    expect(getPack('nope')).toBeUndefined()
  })

  it('getPackLogo is null for packs without a logo or unknown packs', () => {
    expect(getPackLogo(['mystery'])).toBeNull()
    expect(getPackLogo([])).toBeNull()
  })
})
