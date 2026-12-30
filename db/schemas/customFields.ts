import { z } from 'zod'

const NAME_MAX = 60
const VALUE_MAX = 500

// Operator-defined extras on one entity row, stored as an ordered jsonb list
// (a jsonb map would lose the order). Problems are raised on the list itself,
// first one only, so a form can show a single message under the field.
export const customFieldsSchema = z
  .array(z.object({ name: z.string().trim(), value: z.string() }))
  .superRefine((fields, ctx) => {
    const seen = new Set<string>()
    for (const { name, value } of fields) {
      const key = name.toLowerCase()
      let message: string | null = null
      if (!name) message = 'Every custom field needs a name'
      else if (name.length > NAME_MAX) message = `Custom field names can be at most ${NAME_MAX} characters`
      else if (seen.has(key)) message = `Custom field "${name}" is used twice`
      else if (value.length > VALUE_MAX) message = `"${name}" can be at most ${VALUE_MAX} characters`
      if (message) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message })
        return
      }
      seen.add(key)
    }
  })

export type CustomField = z.infer<typeof customFieldsSchema>[number]
