// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { MAX_REQUESTS_PER_MINUTE, overRequestLimit, resetLimits } from '@/lib/access/limits'
import { config, proxy } from '@/proxy'

const visit = (path: string, ip = '10.0.0.1') => proxy(new NextRequest(`http://localhost${path}`, { headers: { 'x-forwarded-for': ip } }))
const useUp = () => { for (let i = 0; i < MAX_REQUESTS_PER_MINUTE; i++) overRequestLimit('10.0.0.1') }

describe('limits on the public broadcast addresses', () => {
  beforeEach(() => resetLimits())

  it('refuses an address that asks too often, and only that one', () => {
    useUp()
    expect(visit('/air/u1').status).toBe(429)
    expect(visit('/api/broadcast/u1/media').status).toBe(429)
    expect(visit('/air/u1', '10.0.0.2').status).toBe(200)
  })

  it('asks a stream to retry: after an error it would never reconnect', async () => {
    useUp()
    const res = visit('/api/broadcast/u1/stream')
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('retry: 10000\n\n')
  })

  it('lets it back in a minute later', () => {
    vi.useFakeTimers()
    useUp()
    expect(visit('/air/u1').status).toBe(429)
    vi.advanceTimersByTime(60_000)
    expect(visit('/air/u1').status).toBe(200)
    vi.useRealTimers()
  })

  it('goes by the address our own server added, not the ones a visitor sent', () => {
    useUp()
    expect(visit('/air/u1', '1.2.3.4, 10.0.0.1').status).toBe(429)
  })

  it('counts an IPv6 network as one visitor: a single one has billions of addresses', () => {
    for (let i = 0; i < MAX_REQUESTS_PER_MINUTE; i++) visit('/air/u1', `2001:db8:0:1::${i.toString(16)}`)
    expect(visit('/air/u1', '2001:0db8::1:aaaa:bbbb:cccc:dddd').status).toBe(429)
    expect(visit('/air/u1', '2001:db8:0:2::1').status).toBe(200)
  })

  it('knows an IPv4 address written as IPv6', () => {
    useUp()
    expect(visit('/air/u1', '::ffff:10.0.0.1').status).toBe(429)
  })

  it('leaves the signed-in area to its session check', () => {
    useUp()
    expect(visit('/api/projects').status).toBe(401)
  })

  it('runs for every public broadcast address', () => {
    expect(config.matcher).toEqual(expect.arrayContaining(['/air/:path*', '/preview/:path*', '/api/broadcast/:path*']))
  })
})
