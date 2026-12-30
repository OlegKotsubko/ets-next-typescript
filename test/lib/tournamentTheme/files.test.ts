import { describe, it, expect } from 'vitest'
import { fontFileName, fontMimeType, MAX_FONT_BYTES, validateFont } from '@/lib/tournamentTheme/files'

const WOFF2 = [0x77, 0x4f, 0x46, 0x32]
const WOFF = [0x77, 0x4f, 0x46, 0x46]
const TTF = [0x00, 0x01, 0x00, 0x00]
const check = (name: string, head: number[], size = 100) => {
  const bytes = new Uint8Array(size)
  bytes.set(head.slice(0, size))
  return validateFont(fontFileName(name), bytes)
}

describe('fontFileName', () => {
  it.each([
    ['Mont-Bold.woff2', 'Mont-Bold.woff2'],
    ['Mont Bold (1).woff2', 'Mont-Bold-1-.woff2'],
    ['..\\..\\dir/Mont.ttf', 'Mont.ttf'],
    ['Шрифт.woff2', 'Шрифт.woff2'],
    ['й.ttf'.normalize('NFD'), 'й.ttf'.normalize('NFC')],
    ['a"b\'.ttf', 'a-b-.ttf'],
  ])('%s → %s', (raw, name) => expect(fontFileName(raw)).toBe(name))
})

describe('validateFont', () => {
  it('accepts woff2, woff and ttf', () => {
    expect(check('a.woff2', WOFF2)).toBeNull()
    expect(check('a.WOFF', WOFF)).toBeNull()
    expect(check('a.ttf', TTF)).toBeNull()
  })
  it('refuses other extensions', () => {
    expect(check('a.otf', TTF)).toMatch(/woff2, woff and ttf/)
    expect(check('a.css', WOFF2)).toMatch(/woff2, woff and ttf/)
  })
  it('refuses a file whose content is not that font format', () => {
    expect(check('a.woff2', [0x89, 0x50, 0x4e, 0x47])).toMatch(/not a valid woff2/)
    expect(check('a.woff2', TTF)).toMatch(/not a valid woff2/)
  })
  it('refuses empty and oversized files and very long names', () => {
    expect(check('a.woff2', [], 0)).toMatch(/empty/)
    expect(check('a.woff2', WOFF2, MAX_FONT_BYTES + 1)).toMatch(/larger than 10 MB/)
    expect(check(`${'a'.repeat(200)}.woff2`, WOFF2)).toMatch(/name/)
  })
})

it('fontMimeType goes by extension', () => {
  expect(fontMimeType('a.WOFF2')).toBe('font/woff2')
  expect(fontMimeType('a.woff')).toBe('font/woff')
  expect(fontMimeType('a.ttf')).toBe('font/ttf')
})
