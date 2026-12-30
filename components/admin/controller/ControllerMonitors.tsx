'use client'
import { useState } from 'react'
import {
  Box, Card, IconButton, MenuItem, Snackbar, Switch, TextField, Tooltip, Typography,
} from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopyOutlined'
import OpenInNewIcon from '@mui/icons-material/OpenInNewOutlined'
import { copyText } from '@/lib/clipboard'
import type { OverlaySize } from '@/lib/overlays/size'
import { ResponsiveIframe } from './ResponsiveIframe'

const DISPLAY_FILTERS = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

const toolSx = {
  borderRadius: '2px',
  width: 43,
  height: 43,
  color: 'background.jumbo',
  '&:hover': { color: 'background.porcelain' },
} as const

const frameBoxSx = {
  display: 'flex',
  justifyContent: 'center',
  minHeight: 0,
  '& > *': { width: '100%' },
} as const

export function airQuery(filter: string): string {
  return filter ? `?filter=${filter}` : ''
}

// Port of etalon ControllerPreview: header (title · Air on/off · Display filter ·
// copy / open the air URL) over the preview monitor. The etalon's "Display"
// picker is gone — there is no display entity; the rundown uuid is the address.
export function ControllerPreview({
  uuid, size, filter, onFilterChange, airVisible, onAirVisibleChange,
}: {
  uuid: string
  /** The canvas of the titles in preview. */
  size?: OverlaySize
  filter: string
  onFilterChange: (filter: string) => void
  airVisible: boolean
  onAirVisibleChange: (visible: boolean) => void
}) {
  const [copied, setCopied] = useState(false)
  const airUrl = () => `${window.location.origin}/air/${uuid}${airQuery(filter)}`

  function copy() {
    copyText(airUrl()).then((ok) => { if (ok) setCopied(true) })
  }

  return (
    <Card elevation={0}
      sx={{
        display: 'flex', flexDirection: 'column', overflow: 'hidden', px: 1, pb: 1, height: '100%',
      }}>
      <Box sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, px: 1, height: 64, gap: 1,
      }}>
        <Typography variant="h6"
          fontWeight="bold">
          Preview
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Switch checked={airVisible}
            onChange={(e) => onAirVisibleChange(e.target.checked)}
            slotProps={{ input: { 'aria-label': 'Show air monitor' } }} />
          <Typography>
            {`Air ${airVisible ? 'on' : 'off'}`}
          </Typography>
        </Box>
        <TextField select
          variant="filled"
          size="small"
          label="Display filter"
          value={filter}
          onChange={(e) => onFilterChange(e.target.value)}
          sx={{ width: { xs: 130, lg: 180 } }}>
          {DISPLAY_FILTERS.map((v) => (
            <MenuItem key={v || 'default'}
              value={v}>
              {v || 'default'}
            </MenuItem>
          ))}
        </TextField>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Tooltip title="Copy air URL">
            <IconButton sx={toolSx}
              onClick={copy}>
              <ContentCopyIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Open air in new tab">
            <IconButton sx={toolSx}
              onClick={() => window.open(airUrl(), '_blank')}>
              <OpenInNewIcon />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
      <Box sx={frameBoxSx}>
        <ResponsiveIframe title="preview"
          size={size}
          src={`/preview/${uuid}`} />
      </Box>
      <Snackbar open={copied}
        autoHideDuration={2000}
        onClose={() => setCopied(false)}
        message="Copied to clipboard" />
    </Card>
  )
}

// Port of etalon ControllerAir: the air monitor, framed red with a red dot
// while anything is on air.
export function ControllerAir({
  uuid, size, filter, isAir,
}: {
  uuid: string
  /** The canvas of the titles this monitor shows. */
  size?: OverlaySize
  filter: string
  isAir: boolean
}) {
  return (
    <Card elevation={0}
      sx={{
        display: 'flex', flexDirection: 'column', overflow: 'hidden', p: 1, height: '100%',
      }}>
      <Box sx={{
        display: 'flex', alignItems: 'center', flexShrink: 0, px: 1, pb: 1, height: 32,
      }}>
        <Typography variant="h6"
          sx={{ m: 0, lineHeight: 1, fontWeight: 700 }}>
          Air
        </Typography>
        {isAir ? (
          <Box aria-label="On air"
            sx={{
              ml: 1, width: 10, height: 10, borderRadius: '50%', bgcolor: 'error.main',
            }} />
        ) : null}
      </Box>
      <Box sx={frameBoxSx}>
        <ResponsiveIframe title="air"
          size={size}
          src={`/air/${uuid}${airQuery(filter)}`}
          isAir={isAir} />
      </Box>
    </Card>
  )
}
