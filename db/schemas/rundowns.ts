import { z } from 'zod'
import { mediaUrl } from './mediaUrl'

export const createRundownSchema = z.object({
  name: z.string().min(1).max(120),
  image: mediaUrl.optional(),
})
export const updateRundownSchema = createRundownSchema.partial()
export type CreateRundownInput = z.infer<typeof createRundownSchema>
export type UpdateRundownInput = z.infer<typeof updateRundownSchema>
