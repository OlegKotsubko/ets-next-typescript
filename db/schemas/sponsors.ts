import { z } from 'zod'
import { mediaUrl } from './mediaUrl'
import { nullableId } from './helpers'

export const createSponsorSchema = z.object({
  name: z.string().min(1).max(120),
  logoUrl: mediaUrl.nullable().optional(), // null clears it
  videoId: nullableId,
})
export const updateSponsorSchema = createSponsorSchema.partial()
export type CreateSponsorInput = z.infer<typeof createSponsorSchema>
export type UpdateSponsorInput = z.infer<typeof updateSponsorSchema>
