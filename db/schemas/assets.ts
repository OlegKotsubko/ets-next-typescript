import { z } from 'zod'
import { requiredText } from './helpers'
import { mediaUrl } from './mediaUrl'

export const createAssetSchema = z.object({
  name: requiredText('Name', { max: 120 }),
  url: mediaUrl,
  assetType: z.enum(['decor', 'background']).default('decor'),
  mimeType: z.string().optional(),
  sizeBytes: z.number().int().optional(),
})
export const updateAssetSchema = createAssetSchema.partial()
export type CreateAssetInput = z.infer<typeof createAssetSchema>
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>
