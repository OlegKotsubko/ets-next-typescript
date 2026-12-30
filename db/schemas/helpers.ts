import { z } from 'zod'

// MUI selects submit option values as strings, and empty fields submit ''.
// These coerce form input into the DB shape: '' → undefined, '5' → 5. For the
// clearable text/date helpers '' → null, which empties the saved column.
export const optionalId = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().int().optional(),
)

export const optionalDate = z.preprocess(
  (v) => (v === '' ? null : v),
  z.string().date('Use the format YYYY-MM-DD').nullable().optional(),
)

// A name the operator must fill in; spaces alone do not count.
export const requiredText = (label: string, { min = 1, max }: { min?: number; max: number }) => {
  const missing = `${label} is required`
  return z.string({ required_error: missing, invalid_type_error: missing }).trim()
    .min(1, missing)
    .min(min, `${label} needs at least ${min} characters`)
    .max(max, `${label} can be at most ${max} characters`)
}

export const optionalText = (max = 120) => z.string().trim().max(max, `Use at most ${max} characters`).nullable().optional()
  .transform((v) => (v === '' ? null : v))

// As optionalId, but null is kept (it clears a nullable reference column).
export const nullableId = z.preprocess(
  (v) => (v === '' || v === undefined ? undefined : (v === null ? null : Number(v))),
  z.number().int().nullable().optional(),
)
