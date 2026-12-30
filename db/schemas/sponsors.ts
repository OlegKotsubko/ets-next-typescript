import { z } from 'zod'
import { customFieldsSchema } from './customFields'
import { requiredMedia } from './mediaUrl'
import { nullableId, requiredText } from './helpers'

export const createSponsorSchema = z.object({
  name: requiredText('Name', { max: 120 }),
  logoUrl: requiredMedia('Logo'), // replaceable, never cleared
  videoId: nullableId,
  customFields: customFieldsSchema.optional(),
})
export const updateSponsorSchema = createSponsorSchema.partial()
export type CreateSponsorInput = z.infer<typeof createSponsorSchema>
export type UpdateSponsorInput = z.infer<typeof updateSponsorSchema>
