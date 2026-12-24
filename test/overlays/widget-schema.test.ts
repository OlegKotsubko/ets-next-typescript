import { describe, it, expect } from 'vitest'
import { defineWidget, text, number, select, checkbox, team } from '@/lib/overlays/widget-schema'

describe('widget-schema DSL', () => {
  const { model, fields } = defineWidget({
    text: text({ default: 'x', canLiveUpdate: true }),
    n: number({ required: true }),
    pick: select({ choices: [['a', 'A'], ['b', 'B']], default: 'a' }),
    on: checkbox({ default: false }),
  })
  const byName = Object.fromEntries(fields.map((f) => [f.name, f]))

  it('coerces and validates via the Zod model', () => {
    const parsed = model.parse({ n: '3', pick: 'a' }) as Record<string, unknown>
    expect(parsed).toMatchObject({ text: 'x', n: 3, pick: 'a', on: false })
    expect(typeof parsed.n).toBe('number')
  })

  it('rejects an out-of-enum select value', () => {
    expect(model.safeParse({ n: 1, pick: 'z' }).success).toBe(false)
  })

  it('rejects a missing required field', () => {
    expect(model.safeParse({ pick: 'a' }).success).toBe(false) // n missing
  })

  it('produces descriptors with humanized labels + metadata', () => {
    expect(byName.text).toMatchObject({ input_type: 'text', label: 'Text', can_live_update: true, default: 'x' })
    expect(byName.n).toMatchObject({ input_type: 'number', required: true, can_live_update: false })
    expect(byName.pick).toMatchObject({ input_type: 'select', choices: [['a', 'A'], ['b', 'B']], default: 'a' })
    expect(byName.on.input_type).toBe('checkbox')
  })
})

describe('number bounds', () => {
  const { model, fields } = defineWidget({
    hours: number({ default: 0, min: 0, max: 24 }),
    minutes: number({ default: 5, min: 0, max: 59 }),
  })
  const byName = Object.fromEntries(fields.map((f) => [f.name, f]))

  it('accepts a value inside the range', () => {
    expect(model.parse({ hours: 1, minutes: 59 })).toMatchObject({ hours: 1, minutes: 59 })
  })

  it('rejects values outside the range', () => {
    expect(model.safeParse({ hours: 25, minutes: 0 }).success).toBe(false)
    expect(model.safeParse({ hours: 0, minutes: 60 }).success).toBe(false)
    expect(model.safeParse({ hours: -1, minutes: 0 }).success).toBe(false)
  })

  it('carries min/max on the descriptor (the admin input clamps with them)', () => {
    expect(byName.hours).toMatchObject({ input_type: 'number', min: 0, max: 24 })
    expect(byName.minutes).toMatchObject({ min: 0, max: 59 })
  })
})

describe('team()', () => {
  const { model, fields } = defineWidget({ left_team: team({ required: true }), right_team: team() })

  it('describes a team picker with no static choices', () => {
    expect(fields[0]).toMatchObject({ name: 'left_team', input_type: 'team', label: 'Left team', required: true })
    expect(fields[0].choices).toBeUndefined()
  })
  it('stores a team id', () => {
    expect(model.parse({ left_team: 7 })).toEqual({ left_team: 7 })
  })
  it('a required team with nothing picked fails with "Choose a team"', () => {
    for (const left_team of [undefined, '', null]) {
      const r = model.safeParse({ left_team })
      expect(r.success).toBe(false)
      expect(r.error?.issues[0].message).toBe('Choose a team')
    }
  })
  it('an optional team may be left empty', () => {
    expect(model.safeParse({ left_team: 1 }).success).toBe(true)
  })
})
