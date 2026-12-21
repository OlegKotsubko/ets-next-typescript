import { describe, it, expect } from 'vitest'
import { dataSectionLabel } from '@/lib/dataSections'

describe('dataSectionLabel', () => {
  it('resolves known slugs and ignores unknown ones', () => {
    expect(dataSectionLabel('teams')).toBe('Teams')
    expect(dataSectionLabel('nope')).toBeUndefined()
    expect(dataSectionLabel(undefined)).toBeUndefined()
  })
})
