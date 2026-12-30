import { describe, it, expect } from 'vitest'
import {
  fontPath, linkFonts, missingFonts, usedFonts,
} from '@/lib/tournamentTheme/css'

const bold = { id: 1, name: 'Mont-Bold.woff2' }
const regular = { id: 2, name: 'Mont.ttf' }
const href = (f: { id: number }) => `/font/${f.id}`
const link = (css: string) => linkFonts(css, [bold, regular], href)

describe('linkFonts', () => {
  it.each([
    'url("fonts/Mont-Bold.woff2")',
    "url('fonts/Mont-Bold.woff2')",
    'url(fonts/Mont-Bold.woff2)',
    'url( "Mont-Bold.woff2" )',
    'url("../fonts/Mont-Bold.woff2")',
    'url("./Mont-Bold.woff2")',
    'url("fonts/Mont-Bold.woff2?v=2#x")',
    'URL("fonts/Mont Bold.woff2")', // the name was saved with a dash for the space
    'url("fonts/Mont%20Bold.woff2")',
  ])('points %s at the added font', (src) => {
    expect(link(`src: ${src} format("woff2");`)).toBe('src: url("/font/1") format("woff2");')
  })

  it('links every font in a list', () => {
    expect(link('src: url(Mont-Bold.woff2), url(Mont.ttf)')).toBe('src: url("/font/1"), url("/font/2")')
  })

  it.each([
    'url("https://cdn.example.com/Mont-Bold.woff2")',
    'url("//cdn.example.com/Mont-Bold.woff2")',
    'url("data:font/woff2;base64,AAAA")',
    'url("#gradient")',
    'url("bg.png")',
    'url("Other.woff2")',
    'url("%E0%A4%A.woff2")',
  ])('leaves %s as it is', (src) => {
    expect(link(`x: ${src};`)).toBe(`x: ${src};`)
  })
})

describe('usedFonts / missingFonts', () => {
  const css = `@font-face { src: url("fonts/Mont-Bold.woff2"), url(Inter.woff2), url(Inter.woff2) }
    body { background: url(bg.png) } a { src: url(https://x.test/Far.woff2) }`
  it('lists the added fonts the CSS uses', () => {
    expect(usedFonts(css, [bold, regular])).toEqual([bold])
  })
  it('lists each font file that is named but not added, once', () => {
    expect(missingFonts(css, [bold, regular])).toEqual(['Inter.woff2'])
  })
  it('ignores what is commented out', () => {
    expect(missingFonts('/* url(Inter.woff2) */', [])).toEqual([])
  })
})

it('fontPath is what the CSS uses', () => {
  expect(fontPath('Mont.ttf')).toBe('fonts/Mont.ttf')
  expect(linkFonts(`url("${fontPath('Mont.ttf')}")`, [regular], href)).toBe('url("/font/2")')
})
