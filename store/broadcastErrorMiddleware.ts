import { isRejectedWithValue, type Middleware } from '@reduxjs/toolkit'
import { describeBroadcastFailure } from '@/lib/broadcast/failure'
import { broadcastApi } from './apis/broadcastApi'
import { broadcastFailed } from './broadcastFeedbackSlice'

type RejectedMeta = { arg?: { endpointName?: string; originalArgs?: { overlayId?: number } } }

// Catches every broadcastApi rejection in one place, so a call site cannot
// forget to handle one — the controller's publish calls are fire-and-forget by
// design, and each new one (thread-widget actions, for instance) is covered the
// moment it is added.
export const broadcastErrorMiddleware: Middleware = (store) => (next) => (action) => {
  if (isRejectedWithValue(action) && String((action as { type: string }).type).startsWith(`${broadcastApi.reducerPath}/`)) {
    const meta = (action as { meta?: RejectedMeta }).meta
    const endpointName = meta?.arg?.endpointName ?? ''
    const { message, stale } = describeBroadcastFailure(endpointName, (action as { payload?: never }).payload)
    store.dispatch(broadcastFailed({ message, stale, overlayId: meta?.arg?.originalArgs?.overlayId }))
  }
  return next(action)
}
