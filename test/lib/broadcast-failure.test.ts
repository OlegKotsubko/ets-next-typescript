import { describe, it, expect } from 'vitest'
import { describeBroadcastFailure } from '@/lib/broadcast/failure'

describe('describeBroadcastFailure', () => {
  it('names the operator action that failed', () => {
    expect(describeBroadcastFailure('preview', { status: 500, data: {} }).message)
      .toMatch(/^Stage to preview failed/)
    expect(describeBroadcastFailure('airAll', { status: 500, data: {} }).message)
      .toMatch(/^AIR failed/)
    expect(describeBroadcastFailure('event', { status: 500, data: {} }).message)
      .toMatch(/^Overlay action failed/)
  })

  it('treats a 404 as a stale card and says what to do', () => {
    const f = describeBroadcastFailure('preview', { status: 404, data: { error: 'Overlay not found' } })
    expect(f.stale).toBe(true)
    expect(f.message).toMatch(/no longer exists/i)
    expect(f.message).toMatch(/refresh/i)
  })

  it('does not mark stale when the RUNDOWN is the missing one', () => {
    const f = describeBroadcastFailure('preview', { status: 404, data: { error: 'Rundown not found' } })
    expect(f.stale).toBe(false)
    expect(f.message).toMatch(/rundown/i)
  })

  it('surfaces field validation messages from a 400', () => {
    const f = describeBroadcastFailure('preview', {
      status: 400,
      data: { error: { field_mapping: [{ field: 'minutes', message: 'Too big: expected number to be <=59' }] } },
    })
    expect(f.stale).toBe(false)
    expect(f.message).toContain('minutes')
    expect(f.message).toContain('<=59')
  })

  it('surfaces a plain string error from a 400 (an undeclared action)', () => {
    const f = describeBroadcastFailure('event', { status: 400, data: { error: "Undeclared action 'explode' for general-text" } })
    expect(f.message).toContain("Undeclared action 'explode'")
  })

  it('explains an expired session', () => {
    expect(describeBroadcastFailure('hide', { status: 401, data: null }).message).toMatch(/sign in/i)
  })

  it('says that the account is blocked', () => {
    expect(describeBroadcastFailure('air', { status: 401, data: { error: 'This account is blocked.' } }).message)
      .toBe('Take to air failed — This account is blocked.')
  })

  it('explains a transport failure', () => {
    expect(describeBroadcastFailure('air', { status: 'FETCH_ERROR', error: 'boom' }).message)
      .toMatch(/could not reach the server/i)
  })

  it('falls back to the status code for anything unrecognised', () => {
    expect(describeBroadcastFailure('hideAll', { status: 503, data: null }).message).toContain('503')
  })

  it('never throws on a shape it has not seen', () => {
    expect(() => describeBroadcastFailure('preview', undefined)).not.toThrow()
    expect(describeBroadcastFailure('preview', undefined).message).toBeTruthy()
  })
})
