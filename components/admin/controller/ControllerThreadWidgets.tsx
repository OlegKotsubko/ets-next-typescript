'use client'
import { Box, Card, Divider, Typography } from '@mui/material'
import { getCatalogEntry } from '@/lib/overlays/catalog'
import { useEventMutation } from '@/store/apis/broadcastApi'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { ThreadWidgetButtons } from './ThreadWidgetButtons'

// Middle-column top: the etalon's ControllerThread widget area. It lists every
// overlay that is LIVE (staged or on air) and whose model declares actions —
// a timer gets start/stop/reset, a listing gets next. Staged overlays are
// included on purpose, so a timer can be rehearsed on the preview monitor.
export function ControllerThreadWidgets({
  overlays, projectId, rundownId, previewIds, airIds,
}: {
  overlays: RundownOverlay[]
  projectId: string
  rundownId: string | number
  previewIds: Set<number>
  airIds: Set<number>
}) {
  const [sendEvent] = useEventMutation()

  const live = overlays
    .filter((o) => previewIds.has(o.id) || airIds.has(o.id))
    .map((o) => ({ overlay: o, actions: getCatalogEntry(o.model)?.actions ?? [] }))
    .filter((row) => row.actions.length > 0)

  return (
    <Card sx={{ p: 1.5, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Typography variant="h6"
        fontWeight="bold"
        sx={{ mb: 1 }}>
        Thread
      </Typography>
      {live.length === 0 ? (
        <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Typography variant="caption"
            color="text.secondary"
            sx={{ textAlign: 'center' }}>
            No thread-widget actions — stage an overlay that has them.
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, overflowY: 'auto' }}>
          {live.map(({ overlay, actions }, i) => (
            <Box key={overlay.id}>
              {i > 0 ? <Divider sx={{ mb: 1 }} /> : null}
              <Typography variant="caption"
                color="text.secondary"
                noWrap
                sx={{ display: 'block', mb: 0.5 }}>
                {overlay.widgetName}
              </Typography>
              {/* Keyed by id so a different overlay never inherits a stale
                  running state when the live set changes. */}
              <ThreadWidgetButtons actions={actions}
                onAction={(action) => sendEvent({
                  projectId, rundownId, overlayId: overlay.id, action,
                })} />
            </Box>
          ))}
        </Box>
      )}
    </Card>
  )
}
