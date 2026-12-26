'use client'
import { useId, useState } from 'react'
import {
  Box, Dialog, DialogContent, DialogTitle, IconButton, MenuItem, TextField,
} from '@mui/material'
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline'
import CloseIcon from '@mui/icons-material/Close'
import type { MediaOption } from '@/components/admin/media/types'

const NONE = ''

// Etalon SelectWithPreview: a filled select over the tournament's saved media
// and a ▶ that previews the chosen one. Pick-only (the controller and the
// overlay's More settings); uploads belong in Data → Videos / Assets. A saved url no longer in the list stays selectable.
export function PreviewSelect({
  label, value, options, onChange, disabled = false, kind = 'video',
}: {
  label: string
  value: string | null
  options: MediaOption[]
  onChange: (url: string | null) => void
  disabled?: boolean
  kind?: 'video' | 'image'
}) {
  const [previewing, setPreviewing] = useState(false)
  const id = useId()
  const listed = value === null || options.some((o) => o.url === value)
  const items = listed ? options : [...options, { name: value.split('/').pop() || value, url: value }]

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <TextField select
        fullWidth
        id={id}
        size="small"
        variant="filled"
        disabled={disabled}
        label={label}
        value={value ?? NONE}
        onChange={(e) => onChange(e.target.value === NONE ? null : e.target.value)}>
        <MenuItem value={NONE}>
          ----
        </MenuItem>
        {items.map((o) => (
          <MenuItem key={o.url}
            value={o.url}>
            {o.name}
          </MenuItem>
        ))}
      </TextField>
      <IconButton aria-label={`Preview ${label}`}
        disabled={disabled || value === null}
        onClick={() => setPreviewing(true)}>
        <PlayCircleOutlineIcon fontSize="large" />
      </IconButton>
      <Dialog open={previewing && value !== null}
        maxWidth="md"
        onClose={() => setPreviewing(false)}
        slotProps={{ paper: { sx: { bgcolor: 'background.neutral', backgroundImage: 'none' } } }}>
        <DialogTitle sx={{
          bgcolor: 'background.shark', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2,
        }}>
          {label}
          <IconButton aria-label="Close preview"
            edge="end"
            onClick={() => setPreviewing(false)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {value && kind === 'image' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value}
              alt={label}
              style={{ display: 'block', maxWidth: 800, width: '100%' }} />
          ) : null}
          {value && kind === 'video' ? (
            <video src={value}
              controls
              autoPlay
              muted
              style={{ display: 'block', maxWidth: 800, width: '100%' }} />
          ) : null}
        </DialogContent>
      </Dialog>
    </Box>
  )
}
