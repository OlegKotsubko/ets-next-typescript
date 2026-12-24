'use client'
import { useId, useState } from 'react'
import {
  Box, Dialog, DialogContent, DialogTitle, IconButton, MenuItem, TextField,
} from '@mui/material'
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline'
import CloseIcon from '@mui/icons-material/Close'

export type MediaOption = { name: string; url: string }
export type MediaOptions = {
  mixers: MediaOption[]
  backgroundVideos: MediaOption[]
  backgroundImages: MediaOption[]
}

const NONE = ''

function fileName(url: string) {
  return url.split('/').pop() || url
}

// Port of etalon SelectWithPreview: a select over the tournament's media plus
// a ▶ that previews the chosen file. A saved url that is no longer in the
// list (the video was deleted) stays selectable, labelled by its file name,
// so opening and saving the form never silently drops it.
export function MediaSelect({
  label, value, options, kind, onChange, disabled = false, size,
}: {
  label: string
  disabled?: boolean
  size?: 'small' | 'medium'
  value: string | null
  options: MediaOption[]
  kind: 'video' | 'image'
  onChange: (url: string | null) => void
}) {
  const [previewing, setPreviewing] = useState(false)
  const id = useId()
  const listed = value === null || options.some((o) => o.url === value)
  const items = listed ? options : [...options, { name: fileName(value), url: value }]

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <TextField select
        fullWidth
        id={id}
        disabled={disabled}
        size={size}
        variant="filled"
        label={label}
        value={value ?? NONE}
        onChange={(e) => onChange(e.target.value === NONE ? null : e.target.value)}>
        <MenuItem value={NONE}>
          None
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
        {/* Etalon SelectWithPreview: title on the left, ✕ on the right. */}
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
          {value && kind === 'video' ? (
            <video src={value}
              controls
              autoPlay
              muted
              style={{ display: 'block', maxWidth: 800, width: '100%' }} />
          ) : null}
          {value && kind === 'image' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value}
              alt={label}
              style={{ display: 'block', maxWidth: 800, width: '100%' }} />
          ) : null}
        </DialogContent>
      </Dialog>
    </Box>
  )
}
