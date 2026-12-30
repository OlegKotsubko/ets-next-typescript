import { describe, it, expect } from 'vitest'
import {
  checkbox, defineModel, number, select, sponsors, team, text,
} from '@/lib/overlays/widget-schema'

describe('widget-schema DSL', () => {
  const { model, fields } = defineModel({
    fields: [
      [text('text', { default: 'x', canLiveUpdate: true }), number('n', { required: true })],
      [select('pick', { choices: [['a', 'A'], ['b', 'B']], default: 'a' }), checkbox('on', { default: false })],
    ],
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
  const { model, fields } = defineModel({
    fields: [[number('hours', { default: 0, min: 0, max: 24 }), number('minutes', { default: 5, min: 0, max: 59 })]],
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
  const { model, fields } = defineModel({ fields: [[team('left_team', { required: true }), team('right_team')]] })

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

describe('sponsors()', () => {
  const { model, fields } = defineModel({ fields: [[sponsors('sponsors')]] })

  it('stores sponsor ids in the picked order and starts empty', () => {
    expect(model.parse({ sponsors: [7, 2] })).toEqual({ sponsors: [7, 2] })
    expect(model.parse({})).toEqual({ sponsors: [] })
    expect(fields[0]).toMatchObject({ input_type: 'sponsors', default: [], can_live_update: false })
  })
  it('refuses anything that is not an id', () => {
    expect(model.safeParse({ sponsors: ['x'] }).success).toBe(false)
  })
})

describe('defineModel layout', () => {
  const place = (fields: { name: string; row: number; column: number; span: number }[]) => (
    fields.map((f) => [f.name, f.row, f.column, f.span])
  )
  const names = (n: number) => Array.from({ length: n }, (_, i) => text(`f${i}`))

  it('shares each row of the 6-column grid equally between its fields', () => {
    const { fields } = defineModel({ fields: [names(3), [text('a')], [text('b'), text('c')]] })
    expect(place(fields)).toEqual([
      ['f0', 1, 1, 2], ['f1', 1, 3, 2], ['f2', 1, 5, 2],
      ['a', 2, 1, 6],
      ['b', 3, 1, 3], ['c', 3, 4, 3],
    ])
    expect(defineModel({ fields: [names(6)] }).fields.map((f) => f.span)).toEqual([1, 1, 1, 1, 1, 1])
  })
  it('refuses a row that does not divide the grid', () => {
    for (const n of [0, 4, 5, 7]) {
      expect(() => defineModel({ fields: [[text('a')], names(n)] })).toThrow(`Row 2 has ${n} fields`)
    }
  })
  it('refuses the same field name twice', () => {
    expect(() => defineModel({ fields: [[text('a')], [text('a')]] })).toThrow('Field "a" is declared twice')
  })
})

describe('extending a model', () => {
  const parent = defineModel({ fields: [[text('a', { default: 'x' })]], actions: ['start'] })
  const child = parent.extend({ fields: [[number('b', { default: 1 }), number('c', { default: 2 })]], actions: ['toggle'] })

  it('adds its rows and buttons below the parent\'s', () => {
    expect(child.fields.map((f) => [f.name, f.row, f.span])).toEqual([['a', 1, 6], ['b', 2, 3], ['c', 2, 3]])
    expect(child.model.parse({})).toEqual({ a: 'x', b: 1, c: 2 })
    expect(child.actions).toEqual(['start', 'toggle'])
  })
  it('leaves the parent as it was', () => {
    expect(parent.fields.map((f) => f.name)).toEqual(['a'])
    expect(parent.model.parse({ b: 5 })).toEqual({ a: 'x' })
    expect(parent.actions).toEqual(['start'])
  })
  it('keeps the parent\'s check and adds its own', () => {
    const a = defineModel({ fields: [[number('n', { default: 1 })]], check: (w) => (w.n > 5 ? { n: 'too big' } : undefined) })
    const b = a.extend({ fields: [[number('m', { default: 1 })]], check: (w) => (w.m > w.n ? { m: 'above n' } : undefined) })
    const issues = (v: unknown) => b.model.safeParse(v).error?.issues.map((i) => [i.path[0], i.message])
    expect(issues({ n: 6, m: 7 })).toEqual([['n', 'too big'], ['m', 'above n']])
    expect(issues({ n: 5, m: 5 })).toBeUndefined()
  })
  it('refuses to declare a parent field again', () => {
    expect(() => parent.extend({ fields: [[text('a')]] })).toThrow('Field "a" is declared twice')
  })
})
