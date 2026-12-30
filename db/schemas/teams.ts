import { z } from 'zod'
import { customFieldsSchema } from './customFields'
import { optionalText, requiredText } from './helpers'
import { mediaUrl } from './mediaUrl'

export const createTeamSchema = z.object({
  name: requiredText('Team name', { min: 2, max: 120 }),
  country: optionalText(),
  socialLinks: z.record(z.string(), z.string()).default({}),
  customFields: customFieldsSchema.optional(),
  logos: z.array(z.object({
    photoType: z.enum(['logo', 'ets_logo', 'ets_graphics']),
    url: mediaUrl,
  })).optional(),
  roster: z.array(z.object({
    playerId: z.number().int(),
    isCaptain: z.boolean().default(false),
    isStandIn: z.boolean().default(false),
  })).max(10).optional(),
})
export const updateTeamSchema = createTeamSchema.partial()
export type CreateTeamInput = z.infer<typeof createTeamSchema>
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>
