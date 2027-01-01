import { describe, it, expect } from 'vitest'
import { can, parseRoles, type Area, type Role } from '@/lib/access/roles'

const AREAS: Area[] = ['admin', 'rundowns', 'midi', 'data', 'library', 'member']
const opens = (...roles: Role[]) => AREAS.filter((a) => can(roles, a))

describe('roles', () => {
  it('open the areas agreed for each', () => {
    expect(opens('superadmin')).toEqual(AREAS)
    expect(opens('title')).toEqual(['rundowns', 'library', 'member'])
    expect(opens('midi')).toEqual(['midi', 'member'])
    expect(opens('data')).toEqual(['data', 'library', 'member'])
  })
  it('add up', () => {
    expect(opens('title', 'midi')).toEqual(['rundowns', 'midi', 'library', 'member'])
  })
  it('read the stored list, ignoring anything unknown', () => {
    expect(parseRoles('midi,title')).toEqual(['title', 'midi'])
    expect(parseRoles('user,supervisor')).toEqual([])
    expect(parseRoles(null)).toEqual([])
    expect(opens(...parseRoles('user'))).toEqual([])
  })
})
