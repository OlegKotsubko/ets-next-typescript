import { describe, it, expect } from 'vitest'
import { updateSponsorSchema, createSponsorSchema } from '@/db/schemas/sponsors'
import { updateTalentSchema } from '@/db/schemas/talents'
import { createRundownSchema, updateRundownSchema } from '@/db/schemas/rundowns'

// Removing an image in the admin saves null; the update schemas must let it through.
describe('clearing media fields', () => {
  it('sponsor video can be cleared with null, but its logo is required', () => {
    expect(updateSponsorSchema.parse({ videoId: null })).toEqual({ videoId: null })
    expect(updateSponsorSchema.safeParse({ logoUrl: null }).success).toBe(false)
  })
  it('talent photo can be cleared with null', () => {
    expect(updateTalentSchema.parse({ photoUrl: null })).toEqual({ photoUrl: null })
  })
  it('a sponsor video id still coerces from a string and treats an empty one as unset', () => {
    expect(createSponsorSchema.parse({ name: 'A', logoUrl: '/a.png', videoId: '5' }).videoId).toBe(5)
    expect(createSponsorSchema.parse({ name: 'A', logoUrl: '/a.png', videoId: '' }).videoId).toBeUndefined()
  })
  it('a rundown image can be cleared on update, but not created as null', () => {
    expect(updateRundownSchema.parse({ image: null })).toEqual({ image: null })
    expect(createRundownSchema.safeParse({ name: 'Show', image: null }).success).toBe(false)
  })
})
