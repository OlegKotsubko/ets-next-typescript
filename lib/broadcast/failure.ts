// Turns an RTK Query rejection from broadcastApi into something an operator can
// act on. Publishing is fire-and-forget from the controller's point of view, so
// a swallowed failure looks exactly like a dead button — and on air that is the
// worst failure mode available.

// What the operator pressed, keyed by endpoint name.
const ACTION_LABEL: Record<string, string> = {
  preview: 'Stage to preview',
  air: 'Take to air',
  airAll: 'AIR',
  hide: 'Hide',
  hideAll: 'Hide all',
  liveUpdate: 'Update',
  event: 'Overlay action',
}

type Rejection = { status?: number | string; data?: unknown; error?: string } | undefined

export type BroadcastFailure = {
  message: string
  // The overlay the card points at is gone from the DB — the cached list is
  // stale and the card should say so rather than silently doing nothing.
  stale: boolean
}

function errorText(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const { error } = data as { error?: unknown }
  if (typeof error === 'string') return error
  if (error && typeof error === 'object') {
    const { field_mapping: fields } = error as { field_mapping?: { field: string; message: string }[] }
    if (Array.isArray(fields) && fields.length) {
      return fields.map((f) => `${f.field}: ${f.message}`).join('; ')
    }
  }
  return null
}

export function describeBroadcastFailure(endpointName: string, rejection: Rejection): BroadcastFailure {
  const label = ACTION_LABEL[endpointName] ?? 'Broadcast action'
  const status = rejection?.status
  const detail = errorText(rejection?.data)

  if (status === 404) {
    // The route checks the rundown first, so distinguish the two 404s: only a
    // missing overlay means this particular card is out of date.
    if (detail === 'Rundown not found') return { message: `${label} failed — this rundown no longer exists.`, stale: false }
    return { message: `${label} failed — this overlay no longer exists. Refresh the page.`, stale: true }
  }
  if (status === 401) return { message: `${label} failed — ${detail ?? 'your session expired. Sign in again.'}`, stale: false }
  if (status === 400) return { message: `${label} rejected — ${detail ?? 'the server refused these values.'}`, stale: false }
  if (typeof status === 'string') return { message: `${label} failed — could not reach the server.`, stale: false }

  return { message: `${label} failed${status ? ` (${status})` : ''}${detail ? ` — ${detail}` : ''}.`, stale: false }
}
