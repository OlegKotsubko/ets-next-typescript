import { describe, it, expect } from 'vitest'
import { themeCssVars } from '@/lib/media/cssVars'
import type { Asset } from '@/lib/entities/assets'
import type { Theme } from '@/lib/entities/themes'

const asset = (o: Partial<Asset> & { id: number; name: string; url: string }): Asset => ({
  projectId: 1,
  assetType: 'decor',
  mimeType: null,
  sizeBytes: null,
  createdAt: '',
  updatedAt: '',
  ...o,
})

const theme = (o: Partial<Theme>): Theme => ({
  id: 1, projectId: 1, name: 't', isActive: true, colors: [], assetIds: [], ...o,
})

describe('themeCssVars', () => {
  it('maps a colour named primary onto the var overlays already read', () => {
    const vars = themeCssVars(theme({ colors: [{ name: 'primary', code: '#ff0000' }] }), [])
    expect(vars['--color-primary']).toBe('#ff0000')
  })

  it('kebab-cases multi-word and mixed-case colour names', () => {
    const vars = themeCssVars(theme({
      colors: [
        { name: 'Background Accent', code: '#111' },
        { name: 'bgAccent', code: '#222' },
        { name: 'text_muted', code: '#333' },
      ],
    }), [])
    expect(vars['--color-background-accent']).toBe('#111')
    expect(vars['--color-bg-accent']).toBe('#222')
    expect(vars['--color-text-muted']).toBe('#333')
  })

  it('emits theme assets as url() vars keyed by asset name', () => {
    const vars = themeCssVars(
      theme({ assetIds: [7] }),
      [asset({ id: 7, name: 'Ring Decor', url: '/media/1/ring.png' })],
    )
    expect(vars['--asset-ring-decor']).toBe('url("/media/1/ring.png")')
  })

  it('skips asset ids with no matching row rather than emitting url("undefined")', () => {
    // themes.asset_ids is an unenforced jsonb array — deleting an asset leaves
    // dangling ids behind, and a dangling id must not reach CSS.
    const vars = themeCssVars(theme({ assetIds: [7, 99] }), [asset({ id: 7, name: 'ok', url: '/media/1/a.png' })])
    expect(vars['--asset-ok']).toBe('url("/media/1/a.png")')
    expect(Object.values(vars).some((v) => v.includes('undefined'))).toBe(false)
    expect(Object.keys(vars)).toHaveLength(1)
  })

  it('escapes quotes in a url so a crafted filename cannot break out of url()', () => {
    const vars = themeCssVars(theme({ assetIds: [7] }), [asset({ id: 7, name: 'x', url: '/media/a").png' })])
    expect(vars['--asset-x']).toBe('url("/media/a%22).png")')
  })

  it('drops colours with a blank name or code', () => {
    const vars = themeCssVars(theme({
      colors: [{ name: '', code: '#fff' }, { name: 'ok', code: '' }, { name: 'good', code: '#0f0' }],
    }), [])
    expect(vars).toEqual({ '--color-good': '#0f0' })
  })

  it('returns an empty map for no active theme', () => {
    expect(themeCssVars(null, [asset({ id: 1, name: 'a', url: '/x.png' })])).toEqual({})
  })
})