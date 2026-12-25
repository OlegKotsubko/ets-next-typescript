import { describe, it, expect } from 'vitest'
import { parseSwapArgs, swapOrigin } from '@/lib/media/swap-host'

describe('swapOrigin', () => {
  const from = 'https://pub-1.r2.dev'
  const to = 'https://media.example.com'
  it('moves an address on the old origin to the new one', () => {
    expect(swapOrigin('https://pub-1.r2.dev/3/a.png', from, to)).toBe('https://media.example.com/3/a.png')
  })
  it('leaves every other address alone', () => {
    for (const url of ['/media/3/a.png', 'https://other.dev/3/a.png', 'https://pub-1.r2.dev.evil.com/a.png']) {
      expect(swapOrigin(url, from, to)).toBe(url)
    }
  })
  it('ignores a trailing slash on either origin', () => {
    expect(swapOrigin('https://pub-1.r2.dev/a.png', `${from}/`, `${to}/`)).toBe('https://media.example.com/a.png')
  })
})

describe('parseSwapArgs', () => {
  it('takes the old and the new origin', () => {
    expect(parseSwapArgs(['https://a.dev', 'https://b.com'])).toEqual({ from: 'https://a.dev', to: 'https://b.com', dryRun: false })
  })
  it('--dry-run may come anywhere', () => {
    expect(parseSwapArgs(['--dry-run', 'https://a.dev', 'https://b.com']).dryRun).toBe(true)
    expect(parseSwapArgs(['https://a.dev', 'https://b.com', '--dry-run']).dryRun).toBe(true)
  })
  it('rejects a missing origin, extra arguments and unknown flags, with the usage line', () => {
    expect(() => parseSwapArgs([])).toThrow(/Usage: .*swap-media-host/)
    expect(() => parseSwapArgs(['https://a.dev'])).toThrow(/Usage/)
    expect(() => parseSwapArgs(['https://a.dev', 'https://b.com', 'https://c.com'])).toThrow(/Usage/)
    expect(() => parseSwapArgs(['--nope', 'https://a.dev', 'https://b.com'])).toThrow(/--nope/)
  })
  it('rejects an origin that is not an http(s) URL', () => {
    expect(() => parseSwapArgs(['pub-1.r2.dev', 'https://b.com'])).toThrow(/http/)
  })
})
