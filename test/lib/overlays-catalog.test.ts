import { describe, it, expect } from 'vitest'
import { defaultWidget, describeModel, getOverlayModel, listCategories, listOverlays } from '@/lib/overlays/catalog'

describe('catalog packs API', () => {
  it('listCategories returns distinct sorted categories', () => {
    const cats = listCategories()
    expect(cats).toContain('general')
    expect([...cats]).toEqual([...cats].sort())
    expect(new Set(cats).size).toBe(cats.length)
  })
  it('listOverlays returns only overlays whose category is in the pack list', () => {
    const res = listOverlays(['general'])
    expect(res.length).toBeGreaterThan(0)
    expect(res.every((e) => e.category === 'general')).toBe(true)
  })
  it('empty packs => empty list (no general fallback)', () => {
    expect(listOverlays([])).toEqual([])
  })
  it('unknown pack => empty', () => {
    expect(listOverlays(['does-not-exist'])).toEqual([])
  })
})

describe('HUD model', () => {
  const model = getOverlayModel('general-hud')!

  it('declares two required team pickers and two live-updatable scores', () => {
    expect(describeModel('general-hud').map((f) => [f.name, f.input_type, f.required, f.can_live_update])).toEqual([
      ['left_team', 'team', true, false],
      ['right_team', 'team', true, false],
      ['left_score', 'number', false, true],
      ['right_score', 'number', false, true],
    ])
  })
  it('accepts two teams and whole, non-negative scores', () => {
    expect(model.parse({ left_team: 1, right_team: 2, left_score: '3', right_score: 0 }))
      .toEqual({ left_team: 1, right_team: 2, left_score: 3, right_score: 0 })
  })
  it('refuses a missing team', () => {
    const r = model.safeParse({ left_team: 1, left_score: 0, right_score: 0 })
    expect(r.error?.issues.map((i) => [i.path[0], i.message])).toEqual([['right_team', 'Choose a team']])
  })
  it('refuses negative or fractional scores', () => {
    for (const left_score of [-1, 1.5]) {
      expect(model.safeParse({ left_team: 1, right_team: 2, left_score, right_score: 0 }).success).toBe(false)
    }
  })
})

describe('defaultWidget', () => {
  it('starts a new overlay from its declared defaults, even when required fields are still empty', () => {
    expect(defaultWidget('general-hud')).toEqual({ left_score: 0, right_score: 0 })
  })
  it('matches what the model fills in for a model with no required fields', () => {
    expect(defaultWidget('general-text')).toEqual(getOverlayModel('general-text')!.parse({}))
  })
})
