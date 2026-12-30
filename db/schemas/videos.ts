import { z } from 'zod'
import { requiredText } from './helpers'
import { mediaUrl } from './mediaUrl'

export const createVideoSchema = z.object({
  name: requiredText('Name', { max: 120 }),
  url: mediaUrl,
  videoType: z.enum(['mixer', 'background']).default('background'),
})
export const updateVideoSchema = createVideoSchema.partial()
export type CreateVideoInput = z.infer<typeof createVideoSchema>
export type UpdateVideoInput = z.infer<typeof updateVideoSchema>
