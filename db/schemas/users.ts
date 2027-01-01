import { z } from 'zod'
import { ROLES } from '@/lib/access/roles'

const password = z.string().min(8, 'At least 8 characters').max(128, 'At most 128 characters')

export const createUserSchema = z.object({
  // Other operators see the name (the MIDI sender list), so it must not give
  // away the address someone signs in with.
  name: z.string().trim().min(1, 'Enter a name').max(100)
    .refine((v) => !v.includes('@'), 'Enter a name, not an email: other users see it'),
  email: z.string().trim().email('Enter a valid email'),
  password,
  roles: z.array(z.enum(ROLES)).min(1, 'Pick at least one role'),
  projectIds: z.array(z.number().int()),
})
export const updateUserSchema = createUserSchema.extend({
  /** Empty keeps the current one. */
  password: z.union([z.literal(''), password]),
  blocked: z.boolean(),
})
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: password,
})
export type CreateUserInput = z.infer<typeof createUserSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
