import { describe, it, expect } from 'vitest'
import { customFieldsSchema } from '@/db/schemas/customFields'
import { createPlayerSchema, updatePlayerSchema } from '@/db/schemas/players'
import { updateTeamSchema } from '@/db/schemas/teams'

const messages = (input: unknown) => customFieldsSchema.safeParse(input).error?.issues.map((i) => i.message)

describe('customFieldsSchema', () => {
  it('keeps the operator order, trims names and allows an empty value', () => {
    expect(customFieldsSchema.parse([{ name: ' Rank ', value: '1' }, { name: 'Age', value: '' }]))
      .toEqual([{ name: 'Rank', value: '1' }, { name: 'Age', value: '' }])
  })
  it('raises one list-level message for a missing or repeated name', () => {
    expect(messages([{ name: ' ', value: 'x' }])).toEqual(['Every custom field needs a name'])
    expect(messages([{ name: 'Rank', value: '1' }, { name: 'rank', value: '2' }]))
      .toEqual(['Custom field "rank" is used twice'])
  })
  it('limits name and value length', () => {
    expect(messages([{ name: 'n'.repeat(61), value: '' }])).toHaveLength(1)
    expect(messages([{ name: 'a', value: 'v'.repeat(501) }])).toHaveLength(1)
    expect(messages([{ name: 'n'.repeat(60), value: 'v'.repeat(500) }])).toBeUndefined()
  })
})

describe('optional entity fields', () => {
  it("turns '' into null so a saved value can be cleared", () => {
    expect(updatePlayerSchema.parse({
      firstName: '', lastName: '', game: '', country: '', birthDate: '',
    })).toEqual({
      firstName: null, lastName: null, game: null, country: null, birthDate: null,
    })
    expect(updateTeamSchema.parse({ country: '' })).toEqual({ country: null })
  })
  it('leaves absent fields absent', () => {
    expect(updatePlayerSchema.parse({ nickname: 'x' })).toEqual({ nickname: 'x' })
  })
  it('takes any plain text as the game and drops the removed fields', () => {
    const parsed = createPlayerSchema.parse({
      nickname: 'x', game: 'Dota 2: Reborn', gameId: '1', position: '1', role: 'carry',
    })
    expect(parsed).toEqual({ nickname: 'x', game: 'Dota 2: Reborn', socialLinks: {} })
  })
  it('still rejects a malformed birth date', () => {
    expect(updatePlayerSchema.safeParse({ birthDate: 'yesterday' }).success).toBe(false)
  })
})
