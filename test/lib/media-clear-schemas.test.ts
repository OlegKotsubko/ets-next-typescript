import { describe, it, expect } from 'vitest'
import { updateSponsorSchema, createSponsorSchema } from '@/db/schemas/sponsors'
import { updateTalentSchema } from '@/db/schemas/talents'

// Removing an image in the admin saves null; the update schemas must let it through.
describe('clearing media fields', () => {
  it('sponsor logo and video can be cleared with null', () => {
    expect(updateSponsorSchema.parse({ logoUrl: null, videoId: null })).toEqual({ logoUrl: null, videoId: null })
  })
  it('talent photo can be cleared with null', () => {
    expect(updateTalentSchema.parse({ photoUrl: null })).toEqual({ photoUrl: null })
  })
  it('a sponsor video id still coerces from a string and treats an empty one as unset', () => {
    expect(createSponsorSchema.parse({ name: 'A', videoId: '5' }).videoId).toBe(5)
    expect(createSponsorSchema.parse({ name: 'A', videoId: '' }).videoId).toBeUndefined()
  })
})
