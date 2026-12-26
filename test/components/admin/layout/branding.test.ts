import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.(tsx?|scss)$/.test(name) ? [path] : []
  })
}
const code = () => [...sources('components'), ...sources('app'), ...sources('lib')]

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

describe('branding', () => {
  it('has no Weplay name in the UI source', () => {
    expect(code().filter((f) => /weplay/i.test(readFileSync(f, 'utf8')))).toEqual([])
  })
  it('has no Weplay artwork left in public/', () => {
    expect(existsSync('public/logo.svg')).toBe(false)
    expect(existsSync('public/logo-mark.svg')).toBe(false)
  })
  it('keeps brand colours in the image files, not in code', () => {
    expect(existsSync('lib/brand.ts')).toBe(false)
    expect(code().filter((f) => /#FF653F/i.test(readFileSync(f, 'utf8')))).toEqual([])
  })
  it('ships the SVG logo and the pack image source', () => {
    expect(readFileSync('public/brand/logo.svg', 'utf8')).toContain('<svg')
    expect(existsSync('brand/general-pack.svg')).toBe(true)
  })
  it('ships favicons as SVG, ICO and PNG images', () => {
    expect(readFileSync('app/(admin)/icon.svg', 'utf8')).toContain('<svg')
    const ico = readFileSync('app/(admin)/favicon.ico')
    expect([...ico.subarray(0, 4)]).toEqual([0, 0, 1, 0])
    for (const file of ['app/(admin)/apple-icon.png', 'public/brand/icon-192.png', 'public/brand/icon-512.png']) {
      expect(readFileSync(file).subarray(0, 8).equals(PNG)).toBe(true)
    }
  })
})
