import { z } from 'zod'

// `team` picks one of the tournament's teams (Data → Teams); it stores the team
// id, and the take routes resolve it to the team's name and logo. `sponsors`
// does the same for an ordered list of sponsors (Data → Sponsors).
export type InputType = 'text' | 'number' | 'select' | 'selectmulti' | 'checkbox' | 'list_object' | 'team' | 'sponsors'

export type FieldDescriptor = {
  name: string
  input_type: InputType
  label: string
  required: boolean
  default?: unknown
  choices?: [value: string, label: string][]
  min?: number // number only — the admin input's clamp, mirroring the Zod bound
  max?: number
  can_live_update: boolean
  needs_players?: boolean // team only — a team without players refuses the take
  // Where the field sits in the operator's form: a 6-column grid, counted from 1.
  row: number
  column: number
  span: number
}

type Described = Omit<FieldDescriptor, 'name' | 'row' | 'column' | 'span'>
type FieldSpec = { name: string; zod: z.ZodTypeAny; descriptor: Described }
type Common = { label?: string; required?: boolean; canLiveUpdate?: boolean }

function base(input_type: InputType, o: Common, extra: Partial<Described> = {}): Described {
  return {
    input_type,
    label: o.label ?? '',
    required: o.required ?? false,
    can_live_update: o.canLiveUpdate ?? false,
    ...extra,
  }
}

// default present → .default(); optional (not required) → .optional(); else bare (required).
function withPresence(zod: z.ZodTypeAny, o: Common & { default?: unknown }): z.ZodTypeAny {
  if (o.default !== undefined) return zod.default(o.default as never)
  if (!o.required) return zod.optional()
  return zod
}

export function text(name: string, o: Common & { default?: string } = {}): FieldSpec {
  return { name, zod: withPresence(z.string(), o), descriptor: base('text', o, { default: o.default }) }
}
export function number(name: string, o: Common & { default?: number; min?: number; max?: number; int?: boolean } = {}): FieldSpec {
  // Bounds go on the coerced number, BEFORE withPresence wraps it in
  // .default()/.optional() — a wrapper has no .min()/.max().
  let zod = z.coerce.number()
  if (o.int) zod = zod.int('Must be a whole number')
  if (o.min !== undefined) zod = zod.min(o.min)
  if (o.max !== undefined) zod = zod.max(o.max)
  return {
    name,
    zod: withPresence(zod, o),
    descriptor: base('number', o, { default: o.default, min: o.min, max: o.max }),
  }
}
export function checkbox(name: string, o: Common & { default?: boolean } = {}): FieldSpec {
  // z.boolean() (not coerce) — coercion would turn the string "false" into true.
  return { name, zod: withPresence(z.boolean(), o), descriptor: base('checkbox', o, { default: o.default }) }
}
export function select(name: string, o: Common & { choices: [string, string][]; default?: string }): FieldSpec {
  const values = o.choices.map((c) => c[0]) as [string, ...string[]]
  return { name, zod: withPresence(z.enum(values), o), descriptor: base('select', o, { default: o.default, choices: o.choices }) }
}
export function selectMulti(name: string, o: Common & { choices: [string, string][]; default?: string[] }): FieldSpec {
  const values = o.choices.map((c) => c[0]) as [string, ...string[]]
  return {
    name,
    zod: withPresence(z.array(z.enum(values)), o),
    descriptor: base('selectmulti', o, { default: o.default, choices: o.choices }),
  }
}
export function team(name: string, o: Common & { needsPlayers?: boolean } = {}): FieldSpec {
  // An empty picker sends '' or null; treat both as "nothing picked" so a
  // required team fails with one clear message instead of a type error.
  const id = z.number({ required_error: 'Choose a team', invalid_type_error: 'Choose a team' })
    .int().positive('Choose a team')
  const zod = z.preprocess((v) => (v === '' || v === null ? undefined : v), o.required ? id : id.optional())
  return { name, zod, descriptor: base('team', o, o.needsPlayers ? { needs_players: true } : {}) }
}
export function sponsors(name: string, o: Omit<Common, 'required' | 'canLiveUpdate'> = {}): FieldSpec {
  // Never live-updatable: only a take turns the ids into names and logos.
  return { name, zod: z.array(z.number().int().positive()).default([]), descriptor: base('sponsors', o, { default: [] }) }
}
export function listObject(name: string, o: Common & { fields: FieldSpec[]; default?: unknown[] }): FieldSpec {
  const shape = Object.fromEntries(o.fields.map((f) => [f.name, f.zod]))
  return { name, zod: withPresence(z.array(z.object(shape)), o), descriptor: base('list_object', o, { default: o.default }) }
}

function humanize(name: string): string {
  return name
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase())
}

const GRID_COLUMNS = 6

// Widget values as a model reads them; what each holds is up to its field.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type WidgetValues = Record<string, any>
type Check = (widget: WidgetValues) => Record<string, string> | undefined

type ModelSpec = {
  /** Rows of the operator's form; the fields of a row share it equally. */
  fields: FieldSpec[][]
  /** Thread-widget buttons, on top of the universal air / preview / hide / update. */
  actions?: readonly string[]
  /**
   * A rule across fields: returns a message for each field that breaks it, or nothing.
   * Runs once every field is valid on its own; a message refuses the take.
   */
  check?: Check
}

export type TitleModel = {
  model: z.ZodType<WidgetValues, z.ZodTypeDef, unknown>
  fields: FieldDescriptor[]
  actions: readonly string[]
  /** A new model with this one's rows and buttons, then its own below. */
  extend: (more: ModelSpec) => TitleModel
}

// One title model: its fields, how the form lays them out, and its buttons.
// It feeds the operator's form, the thread widget, and the validation of what
// Preview and Air receive.
export function defineModel({ fields: rows, actions = [], check = () => undefined }: ModelSpec): TitleModel {
  const zodShape: Record<string, z.ZodTypeAny> = {}
  const fields: FieldDescriptor[] = []
  rows.forEach((row, r) => {
    const span = GRID_COLUMNS / row.length
    if (!Number.isInteger(span)) {
      throw new Error(`Row ${r + 1} has ${row.length} fields; a row holds 1, 2, 3 or 6`)
    }
    row.forEach((spec, i) => {
      if (spec.name in zodShape) throw new Error(`Field "${spec.name}" is declared twice`)
      zodShape[spec.name] = spec.zod
      fields.push({
        name: spec.name,
        ...spec.descriptor,
        label: spec.descriptor.label || humanize(spec.name),
        row: r + 1,
        column: i * span + 1,
        span,
      })
    })
  })
  return {
    model: z.object(zodShape).superRefine((widget, ctx) => {
      for (const [field, message] of Object.entries(check(widget) ?? {})) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message })
      }
    }),
    fields,
    actions,
    extend: (more) => defineModel({
      fields: [...rows, ...more.fields],
      actions: [...actions, ...(more.actions ?? [])],
      check: (widget) => ({ ...check(widget), ...more.check?.(widget) }),
    }),
  }
}
