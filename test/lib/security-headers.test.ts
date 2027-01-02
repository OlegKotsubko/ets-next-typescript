// @vitest-environment node
import { describe, expect, it } from 'vitest'
import nextConfig from '@/next.config.mjs'

const rules = await nextConfig.headers!()
const headersOf = (source: string) => Object.fromEntries(
  rules.find((r) => r.source === source)!.headers.map(({ key, value }) => [key, value]),
)

describe('security headers', () => {
  it('cover every page', () => {
    const all = headersOf('/:path*')
    expect(all['X-Content-Type-Options']).toBe('nosniff')
    // The controller shows /preview and /air in frames of its own.
    expect(all['Content-Security-Policy']).toContain("frame-ancestors 'self'")
    expect(all['Content-Security-Policy']).toContain("object-src 'none'")
    expect(all['Content-Security-Policy']).not.toContain('unsafe-eval')
  })

  it('run no scripts from uploaded files, and win over the general rule', () => {
    expect(headersOf('/media/:path*')['Content-Security-Policy']).toMatch(/^sandbox; default-src 'none'/)
    expect(rules.at(-1)!.source).toBe('/media/:path*')
  })

  it('has no image optimizer to attack', () => {
    expect(nextConfig.images?.unoptimized).toBe(true)
  })
})
