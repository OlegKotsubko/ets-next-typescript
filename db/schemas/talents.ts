import { z } from 'zod'
import { customFieldsSchema } from './customFields'
import { requiredText } from './helpers'
import { mediaUrl } from './mediaUrl'

export const createTalentSchema = z.object({
  nickname: requiredText('Nickname', { max: 60 }),
  socialLinks: z.record(z.string(), z.string()).default({}),
  customFields: customFieldsSchema.optional(),
  photoUrl: mediaUrl.nullable().optional(), // null clears it
})
export const updateTalentSchema = createTalentSchema.partial()
export type CreateTalentInput = z.infer<typeof createTalentSchema>
export type UpdateTalentInput = z.infer<typeof updateTalentSchema>
