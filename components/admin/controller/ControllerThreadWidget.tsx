'use client'
import { Box, Card, IconButton, Typography } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import FilterListSharpIcon from '@mui/icons-material/FilterListSharp'
import LayersSharpIcon from '@mui/icons-material/LayersSharp'
import { getCatalogEntry } from '@/lib/overlays/catalog'
import { useEventMutation, useHideMutation } from '@/store/apis/broadcastApi'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { threadButtonId } from './buttonIds'
import { ThreadWidgetButtons } from './ThreadWidgetButtons'

function IconTile({ children }: { children: React.ReactNode }) {
  return (
    <Card elevation={5}
      sx={{
        width: 24,
        height: 24,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '2px',
        '& svg': { fontSize: 16 },
      }}>
      {children}
    </Card>
  )
}

// Port of the etalon's ControllerThreadWidget: one live overlay inside the
// thread's preview or air list — `layer [icon]  [filter [icon]]  name  [×]`,
// with the overlay's declared thread-widget actions underneath.
// The × hides it: from preview (blue) or, in the air list, from air AND
// preview (orange) — exactly the etalon's per-type behaviour.
export function ControllerThreadWidget({
  overlay, type, projectId, rundownId,
}: {
  overlay: RundownOverlay
  type: 'preview' | 'air'
  projectId: string
  rundownId: string | number
}) {
  const [hide] = useHideMutation()
  const [sendEvent] = useEventMutation()
  const ctx = { projectId, rundownId, overlayId: overlay.id }
  const actions = getCatalogEntry(overlay.model)?.actions ?? []

  async function onClose() {
    if (type === 'air') await hide({ ...ctx, channel: 'air' })
    await hide({ ...ctx, channel: 'preview' })
  }

  return (
    <Card elevation={0}
      sx={{ width: '100%', flexShrink: 0 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 0.5, p: 1 }}>
        <Box sx={{
          display: 'flex', alignItems: 'center', flexGrow: 1, overflow: 'hidden', gap: 1.5,
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography>
              {overlay.layer}
            </Typography>
            <IconTile>
              <LayersSharpIcon />
            </IconTile>
          </Box>
          {overlay.displayFilter ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Typography>
                {overlay.displayFilter}
              </Typography>
              <IconTile>
                <FilterListSharpIcon />
              </IconTile>
            </Box>
          ) : null}
          <Typography noWrap>
            {overlay.widgetName}
          </Typography>
        </Box>
        <IconButton id={threadButtonId(overlay.id, type, 'hide')}
          size="small"
          aria-label={type === 'air' ? `Hide ${overlay.widgetName} from air` : `Hide ${overlay.widgetName} from preview`}
          onClick={onClose}
          sx={{
            width: 32,
            height: 32,
            borderRadius: '2px',
            color: 'background.porcelain',
            bgcolor: type === 'preview' ? 'secondary.main' : 'warning.main',
            '&:hover': { bgcolor: type === 'preview' ? 'secondary.main' : 'warning.main', opacity: 0.8 },
          }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
      {actions.length ? (
        <ThreadWidgetButtons actions={actions}
          idOf={(action) => threadButtonId(overlay.id, type, action)}
          onAction={(action) => sendEvent({ ...ctx, action, channel: type })} />
      ) : null}
    </Card>
  )
}
