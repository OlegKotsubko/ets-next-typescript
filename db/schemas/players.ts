import { z } from 'zod'
import { mediaUrl } from './mediaUrl'
import { customFieldsSchema } from './customFields'
import { optionalDate, optionalText, requiredText } from './helpers'

const photoType = z.enum(['avatar', 'left', 'right', 'roster', 'left_lg', 'right_lg', 'statistics'])

export const createPlayerSchema = z.object({
  nickname: requiredText('Nickname', { max: 25 }),
  firstName: optionalText(25),
  lastName: optionalText(25),
  game: optionalText(60),
  country: optionalText(),
  birthDate: optionalDate,
  socialLinks: z.record(z.string(), z.string()).default({}),
  customFields: customFieldsSchema.optional(),
  photos: z.array(z.object({ photoType, url: mediaUrl })).optional(),
})
export const updatePlayerSchema = createPlayerSchema.partial()
export type CreatePlayerInput = z.infer<typeof createPlayerSchema>
export type UpdatePlayerInput = z.infer<typeof updatePlayerSchema>
