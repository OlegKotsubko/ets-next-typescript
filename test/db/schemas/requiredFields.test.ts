import { describe, it, expect } from 'vitest'
import { createPlayerSchema, updatePlayerSchema } from '@/db/schemas/players'
import { createTeamSchema, updateTeamSchema } from '@/db/schemas/teams'
import { createTalentSchema } from '@/db/schemas/talents'
import { createSponsorSchema, updateSponsorSchema } from '@/db/schemas/sponsors'
import { createAssetSchema } from '@/db/schemas/assets'
import { createVideoSchema } from '@/db/schemas/videos'

describe('required entity fields', () => {
  it.each([
    ['player', createPlayerSchema, { nickname: ['Nickname is required'] }],
    ['team', createTeamSchema, { name: ['Team name is required'] }],
    ['talent', createTalentSchema, { nickname: ['Nickname is required'] }],
    ['sponsor', createSponsorSchema, { name: ['Name is required'], logoUrl: ['Logo is required'] }],
    ['asset', createAssetSchema, { name: ['Name is required'], url: ['File is required'] }],
    ['video', createVideoSchema, { name: ['Name is required'], url: ['File is required'] }],
  ] as const)('an empty %s names exactly what is missing', (_name, schema, errors) => {
    expect(schema.safeParse({}).error?.flatten().fieldErrors).toEqual(errors)
  })

  it('spaces do not count as a name, and an update cannot blank one', () => {
    expect(createPlayerSchema.safeParse({ nickname: '   ' }).success).toBe(false)
    expect(updatePlayerSchema.safeParse({ nickname: '' }).success).toBe(false)
    expect(updateTeamSchema.safeParse({ name: ' ' }).success).toBe(false)
    expect(updateSponsorSchema.safeParse({ logoUrl: null }).success).toBe(false)
    expect(createPlayerSchema.parse({ nickname: ' Sunny ' }).nickname).toBe('Sunny')
  })
})
