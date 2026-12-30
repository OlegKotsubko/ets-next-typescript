// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
// @ts-expect-error -- @types/react-dom is not installed
import { renderToStaticMarkup } from 'react-dom/server'

const connection = vi.fn(async () => undefined)
vi.mock('next/server', () => ({ connection }))
const getRundownTheme = vi.fn()
vi.mock('@/lib/tournamentTheme/load', () => ({ getRundownTheme }))
const { BroadcastTheme } = await import('@/components/broadcast/BroadcastTheme')

const html = async () => renderToStaticMarkup(<html lang="en">
  <head />
  <body>
    {await BroadcastTheme({ rundownUuid: 'rd' })}
  </body>
</html>)
const font = (id: number, name: string) => ({ id, name, url: `/media/3/fonts/${id}.woff2`, sizeBytes: 1 })

describe('BroadcastTheme', () => {
  beforeEach(() => vi.clearAllMocks())

  it('links the stylesheet and preloads only the fonts the CSS uses', async () => {
    getRundownTheme.mockResolvedValue({ css: 'x: url(fonts/A.woff2)', fonts: [font(1, 'A.woff2'), font(2, 'B.woff2')] })
    const out = await html()
    expect(out).toContain('href="/api/broadcast/rd/theme/styles.css"')
    expect(out).toContain('href="/api/broadcast/rd/theme/fonts/1?v=1.woff2"')
    expect(out).toMatch(/crossorigin/i)
    expect(out).not.toContain('fonts/2')
    expect(connection).toHaveBeenCalled() // read per request, never prerendered
  })

  it('links nothing for an empty theme, an unknown rundown or a failed lookup', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    getRundownTheme.mockResolvedValueOnce({ css: ' ', fonts: [] }).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('db down'))
    for (let i = 0; i < 3; i += 1) expect(await html()).not.toContain('<link')
  })
})
