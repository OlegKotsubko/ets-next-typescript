'use client'
import {
  Box, Button, Card, IconButton, MenuItem, Switch, TextField, Tooltip, Typography,
} from '@mui/material'
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline'
import { useAirAllMutation, useHideAllMutation } from '@/store/apis/broadcastApi'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { ControllerThreadWidget } from './ControllerThreadWidget'
import { scrollSx } from './ControllerPrimitives'

// Port of etalon ControllerThread: the stinger settings row over a
// `1fr 64px 1fr` stack — what is staged on preview, the master HIDE / AIR
// switcher, and what is on air. Each live overlay is a ControllerThreadWidget
// (layer, filter, name, × and its declared thread-widget actions).
export function ControllerThread({
  overlays, projectId, rundownId, previewIds, airIds,
}: {
  overlays: RundownOverlay[]
  projectId: string
  rundownId: string | number
  previewIds: Set<number>
  airIds: Set<number>
}) {
  const inPreview = overlays.filter((o) => previewIds.has(o.id))
  const inAir = overlays.filter((o) => airIds.has(o.id))

  return (
    <Card elevation={0}
      sx={{
        display: 'grid', gridTemplateRows: 'auto 1fr', px: 1, pb: 1, height: '100%', minHeight: 0,
      }}>
      <ThreadSettings />
      <Box sx={{
        display: 'grid', gridTemplateRows: 'minmax(0, 1fr) 64px minmax(0, 1fr)', gap: 1, minHeight: 0,
      }}>
        <ThreadList label="Preview"
          type="preview"
          overlays={inPreview}
          projectId={projectId}
          rundownId={rundownId} />
        <ThreadButtons projectId={projectId}
          rundownId={rundownId} />
        <ThreadList label="Air"
          type="air"
          overlays={inAir}
          projectId={projectId}
          rundownId={rundownId} />
      </Box>
    </Card>
  )
}

// Etalon ControllerThreadSettings. Stinger mixers are not built yet (see
// docs/roadmap.md), so the row is drawn for layout parity but inert.
function ThreadSettings() {
  return (
    <Tooltip title="Stinger mixers are not built yet"
      placement="top">
      <Box sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 1, gap: 2,
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Switch checked={false}
            disabled
            slotProps={{ input: { 'aria-label': 'Stinger' } }} />
          <Typography color="text.secondary">
Stinger off
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, maxWidth: 200 }}>
          <TextField select
            fullWidth
            disabled
            size="small"
            variant="filled"
            label="Inner Mixer"
            value="">
            <MenuItem value="">
—
            </MenuItem>
          </TextField>
          <IconButton disabled
            aria-label="Play mixer">
            <PlayCircleOutlineIcon fontSize="large" />
          </IconButton>
        </Box>
      </Box>
    </Tooltip>
  )
}

function ThreadList({
  label, type, overlays, projectId, rundownId,
}: {
  label: string
  type: 'preview' | 'air'
  overlays: RundownOverlay[]
  projectId: string
  rundownId: string | number
}) {
  return (
    <Card elevation={1}
      aria-label={`${label} thread`}
      sx={{ bgcolor: 'background.neutral', minHeight: 0, ...scrollSx }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 1 }}>
        {overlays.map((o) => (
          // Keyed by type + id so a widget moving preview → air starts with
          // fresh action state instead of inheriting the preview card's.
          <ControllerThreadWidget key={`${type}-${o.id}`}
            overlay={o}
            type={type}
            projectId={projectId}
            rundownId={rundownId} />
        ))}
      </Box>
    </Card>
  )
}

// Etalon ControllerThreadButtons: HIDE clears preview + air; AIR takes the
// whole staged preview set to air.
function ThreadButtons({ projectId, rundownId }: { projectId: string; rundownId: string | number }) {
  const [airAll] = useAirAllMutation()
  const [hideAll] = useHideAllMutation()

  async function hideEverything() {
    await hideAll({ projectId, rundownId, channel: 'air' })
    await hideAll({ projectId, rundownId, channel: 'preview' })
  }

  const big = { height: 48, fontSize: 32, lineHeight: 1 }
  return (
    <Card elevation={1}
      sx={{ bgcolor: 'background.neutral' }}>
      <Box sx={{
        display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', alignItems: 'center', gap: 1, p: 1, height: '100%',
      }}>
        <Button color="warning"
          variant="contained"
          size="large"
          sx={big}
          onClick={hideEverything}>
          Hide
        </Button>
        <Button color="error"
          variant="contained"
          size="large"
          sx={big}
          onClick={() => airAll({ projectId, rundownId })}>
          AIR
        </Button>
      </Box>
    </Card>
  )
}
