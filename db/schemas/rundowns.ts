import { z } from 'zod'
import { mediaUrl } from './mediaUrl'

export const createRundownSchema = z.object({
  name: z.string().min(1).max(120),
  image: mediaUrl.optional(),
})
// null clears the image (the editor's Remove).
export const updateRundownSchema = createRundownSchema.partial().extend({ image: mediaUrl.nullable().optional() })
export type CreateRundownInput = z.infer<typeof createRundownSchema>
export type UpdateRundownInput = z.infer<typeof updateRundownSchema>
