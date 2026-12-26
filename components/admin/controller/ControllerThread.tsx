'use client'
import {
  Box, Button, Card, Switch, Typography,
} from '@mui/material'
import { useAirAllMutation, useHideAllMutation } from '@/store/apis/broadcastApi'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { ControllerThreadWidget } from './ControllerThreadWidget'
import { scrollSx } from './ControllerPrimitives'
import { useControllerStinger } from './StingerContext'
import { MediaField } from '@/components/admin/media/MediaField'
import type { MediaOption } from '@/components/admin/media/types'

// Port of etalon ControllerThread: the stinger settings row over a
// `1fr 64px 1fr` stack — what is staged on preview, the master HIDE / AIR
// switcher, and what is on air. Each live overlay is a ControllerThreadWidget
// (layer, filter, name, × and its declared thread-widget actions).
export function ControllerThread({
  overlays, projectId, rundownId, previewIds, airIds, mixers = [],
}: {
  overlays: RundownOverlay[]
  /** The tournament's mixer videos, for the stinger picker. */
  mixers?: MediaOption[]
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
      <ThreadSettings mixers={mixers}
        projectId={projectId} />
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

// Etalon ControllerThreadSettings: the global stinger. When on, a fullscreen
// take (stage, or AIR) plays the picked video over the whole canvas and cuts
// to the new picture at its midpoint.
function ThreadSettings({ mixers, projectId }: { mixers: MediaOption[]; projectId: string }) {
  const { setting, update } = useControllerStinger()
  return (
    <Box sx={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 1, gap: 2,
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Switch checked={setting.enabled}
          onChange={(e) => update({ enabled: e.target.checked })}
          slotProps={{ input: { 'aria-label': 'Stinger' } }} />
        <Typography color={setting.enabled ? 'text.primary' : 'text.secondary'}>
          {setting.enabled ? 'Stinger on' : 'Stinger off'}
        </Typography>
      </Box>
      <Box sx={{ flexGrow: 1, maxWidth: 260 }}>
        <MediaField label="Stinger video"
          projectId={projectId}
          kind="video"
          shape="wide"
          compact
          disabled={!setting.enabled}
          value={setting.url}
          library={mixers}
          onChange={(url) => update({ url: url as string | null })} />
      </Box>
    </Box>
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
  const { activeStinger } = useControllerStinger()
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
          onClick={() => airAll({ projectId, rundownId, stinger: activeStinger })}>
          AIR
        </Button>
      </Box>
    </Card>
  )
}
