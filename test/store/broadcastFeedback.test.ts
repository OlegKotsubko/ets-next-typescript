import { describe, it, expect, beforeEach } from 'vitest'
import { isRejectedWithValue } from '@reduxjs/toolkit'
import { store } from '@/store'
import { dismissBroadcastFailure } from '@/store/broadcastFeedbackSlice'

const feedback = () => store.getState().broadcastFeedback

// The shape RTK Query dispatches when a mutation comes back non-2xx. Building it
// by hand keeps the test off the network (fetchBaseQuery cannot resolve the
// relative baseUrl under jsdom); the assertion below pins the shape against
// RTK's own matcher so this cannot silently drift.
function rejection(endpointName: string, status: number | string, data: unknown, originalArgs: unknown) {
  return {
    type: 'broadcastApi/executeMutation/rejected',
    payload: { status, data },
    meta: {
      arg: { endpointName, originalArgs, type: 'mutation' },
      requestStatus: 'rejected' as const,
      requestId: 'r1',
      rejectedWithValue: true,
      aborted: false,
      condition: false,
    },
    error: { message: 'Rejected' },
  }
}
const fail = (status: number | string, data: unknown, overlayId?: number, endpoint = 'preview') => store.dispatch(
  rejection(endpoint, status, data, { projectId: '1', rundownId: '1', overlayId }),
)

describe('broadcast failure feedback', () => {
  beforeEach(() => { store.dispatch(dismissBroadcastFailure()) })

  it('the crafted action is what RTK itself calls a rejected-with-value action', () => {
    expect(isRejectedWithValue(rejection('preview', 500, {}, {}))).toBe(true)
  })

  it('reports a failed publish to the operator instead of swallowing it', () => {
    fail(500, { error: 'boom' }, 5)
    expect(feedback().failure?.message).toMatch(/Stage to preview failed/)
  })

  it('marks the overlay stale on a 404 so its card can say so', () => {
    fail(404, { error: 'Overlay not found' }, 42)
    expect(feedback().failure?.message).toMatch(/no longer exists/)
    expect(feedback().staleOverlayIds).toContain(42)
  })

  it('does not mark anything stale when the rundown is the missing one', () => {
    fail(404, { error: 'Rundown not found' }, 7)
    expect(feedback().staleOverlayIds).not.toContain(7)
  })

  it('covers thread-widget actions too', () => {
    fail(400, { error: "Undeclared action 'explode' for general-text" }, 5, 'event')
    expect(feedback().failure?.message).toMatch(/Overlay action rejected/)
    expect(feedback().failure?.message).toMatch(/Undeclared action/)
  })

  it('ignores rejections from other APIs', () => {
    store.dispatch({
      ...rejection('listPlayers', 500, {}, {}),
      type: 'playersApi/executeQuery/rejected',
    })
    expect(feedback().failure).toBeNull()
  })

  it('the operator can dismiss the message', () => {
    fail(500, {}, 5)
    expect(feedback().failure).not.toBeNull()
    store.dispatch(dismissBroadcastFailure())
    expect(feedback().failure).toBeNull()
  })
})
