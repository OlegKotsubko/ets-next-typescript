import { z } from 'zod'

// `team` picks one of the tournament's teams (Data → Teams); it stores the team
// id, and the take routes resolve it to the team's name and logo.
export type InputType = 'text' | 'number' | 'select' | 'selectmulti' | 'checkbox' | 'list_object' | 'team'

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
}

type FieldSpec = { zod: z.ZodTypeAny; descriptor: Omit<FieldDescriptor, 'name'> }
type Common = { label?: string; required?: boolean; canLiveUpdate?: boolean }

function base(input_type: InputType, o: Common, extra: Partial<FieldDescriptor> = {}): Omit<FieldDescriptor, 'name'> {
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

export function text(o: Common & { default?: string } = {}): FieldSpec {
  return { zod: withPresence(z.string(), o), descriptor: base('text', o, { default: o.default }) }
}
export function number(o: Common & { default?: number; min?: number; max?: number; int?: boolean } = {}): FieldSpec {
  // Bounds go on the coerced number, BEFORE withPresence wraps it in
  // .default()/.optional() — a wrapper has no .min()/.max().
  let zod = z.coerce.number()
  if (o.int) zod = zod.int('Must be a whole number')
  if (o.min !== undefined) zod = zod.min(o.min)
  if (o.max !== undefined) zod = zod.max(o.max)
  return {
    zod: withPresence(zod, o),
    descriptor: base('number', o, { default: o.default, min: o.min, max: o.max }),
  }
}
export function checkbox(o: Common & { default?: boolean } = {}): FieldSpec {
  // z.boolean() (not coerce) — coercion would turn the string "false" into true.
  return { zod: withPresence(z.boolean(), o), descriptor: base('checkbox', o, { default: o.default }) }
}
export function select(o: Common & { choices: [string, string][]; default?: string }): FieldSpec {
  const values = o.choices.map((c) => c[0]) as [string, ...string[]]
  return { zod: withPresence(z.enum(values), o), descriptor: base('select', o, { default: o.default, choices: o.choices }) }
}
export function selectMulti(o: Common & { choices: [string, string][]; default?: string[] }): FieldSpec {
  const values = o.choices.map((c) => c[0]) as [string, ...string[]]
  return { zod: withPresence(z.array(z.enum(values)), o), descriptor: base('selectmulti', o, { default: o.default, choices: o.choices }) }
}
export function team(o: Common = {}): FieldSpec {
  // An empty picker sends '' or null; treat both as "nothing picked" so a
  // required team fails with one clear message instead of a type error.
  const id = z.number({ required_error: 'Choose a team', invalid_type_error: 'Choose a team' })
    .int().positive('Choose a team')
  const zod = z.preprocess((v) => (v === '' || v === null ? undefined : v), o.required ? id : id.optional())
  return { zod, descriptor: base('team', o) }
}
export function listObject(o: Common & { fields: Record<string, FieldSpec>; default?: unknown[] }): FieldSpec {
  const shape = Object.fromEntries(Object.entries(o.fields).map(([k, v]) => [k, v.zod]))
  return { zod: withPresence(z.array(z.object(shape)), o), descriptor: base('list_object', o, { default: o.default }) }
}

function humanize(name: string): string {
  return name
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase())
}

export function defineWidget<S extends Record<string, FieldSpec>>(shape: S) {
  const zodShape: Record<string, z.ZodTypeAny> = {}
  const fields: FieldDescriptor[] = []
  for (const [name, spec] of Object.entries(shape)) {
    zodShape[name] = spec.zod
    fields.push({ name, ...spec.descriptor, label: spec.descriptor.label || humanize(name) })
  }
  return { model: z.object(zodShape), fields }
}
