'use client'
import { useRef, useState } from 'react'
import {
  Alert, Box, Button, LinearProgress, List, ListItem, ListItemText, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ContentCopyIcon from '@mui/icons-material/ContentCopyOutlined'
import DeleteIcon from '@mui/icons-material/Delete'
import { useAddThemeFontMutation, useDeleteThemeFontMutation } from '@/store/apis/themeApi'
import { ConfirmDeleteDialog } from '@/components/admin/crud/ConfirmDeleteDialog'
import { copyText } from '@/lib/clipboard'
import { getErrorMessage } from '@/lib/errors/getErrorMessage'
import { fontPath, usedFonts } from '@/lib/tournamentTheme/css'
import { FONT_ACCEPT, MAX_FONT_BYTES } from '@/lib/tournamentTheme/files'
import type { ThemeFont, TournamentTheme } from '@/lib/tournamentTheme/types'

export type Notify = (text: string, severity?: 'success' | 'error') => void

export function FontsPanel({ projectId, theme, notify }: {
  projectId: string
  theme: TournamentTheme
  notify: Notify
}) {
  const [addFont] = useAddThemeFontMutation()
  const [deleteFont] = useDeleteThemeFontMutation()
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState<string[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [deleting, setDeleting] = useState<ThemeFont | null>(null)

  async function add(files: File[]) {
    setErrors([])
    setUploading(files.map((f) => f.name))
    // One at a time: two files with the same name must not race.
    for (const file of files) {
      try {
        if (file.size > MAX_FONT_BYTES) throw new Error('the font is larger than 10 MB')
        await addFont({ projectId, file }).unwrap()
      } catch (err) {
        const reason = getErrorMessage(err, 'upload failed — please try again')
        setErrors((prev) => [...prev, `${file.name}: ${reason}`])
      }
      setUploading((prev) => prev.slice(1))
    }
  }

  async function copy(font: ThemeFont) {
    const path = fontPath(font.name)
    if (await copyText(path)) notify(`Copied ${path}`)
    else notify('Could not copy the path', 'error')
  }

  const stillUsed = deleting !== null && usedFonts(theme.css, [deleting]).length > 0
    ? ' The saved CSS still uses it: titles will show a fallback font.' : ''

  return (
    <Box component="section"
      aria-labelledby="theme-fonts-heading"
      sx={{ minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
        <Typography id="theme-fonts-heading"
          variant="h6"
          sx={{ fontWeight: 700, mr: 'auto' }}>
          Fonts
        </Typography>
        <Button size="small"
          variant="contained"
          startIcon={<AddIcon />}
          disabled={uploading.length > 0}
          onClick={() => input.current?.click()}>
          Add font
        </Button>
        <input ref={input}
          hidden
          multiple
          type="file"
          accept={FONT_ACCEPT}
          aria-label="Font files"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            e.target.value = '' // the same file can be picked again
            if (files.length) void add(files)
          }} />
      </Box>
      {errors.map((message) => (
        <Alert key={message}
          severity="error"
          sx={{ mb: 1 }}>
          {message}
        </Alert>
      ))}
      {theme.fonts.length === 0 && uploading.length === 0 && (
        <Typography color="text.secondary">
          No fonts yet. Add woff2, woff or ttf files, then paste their path into the CSS.
        </Typography>
      )}
      <List disablePadding>
        {theme.fonts.map((font) => (
          <ListItem key={font.id}
            divider
            disableGutters
            sx={{ flexWrap: 'wrap', columnGap: 1 }}>
            <ListItemText primary={font.name}
              secondary={`${Math.max(1, Math.round(font.sizeBytes / 1024))} KB`}
              sx={{ minWidth: 140, overflowWrap: 'anywhere' }} />
            <Button size="small"
              startIcon={<ContentCopyIcon />}
              aria-label={`Copy path of ${font.name}`}
              onClick={() => copy(font)}>
              Copy path
            </Button>
            <Button size="small"
              color="error"
              startIcon={<DeleteIcon />}
              aria-label={`Delete ${font.name}`}
              onClick={() => setDeleting(font)}>
              Delete
            </Button>
          </ListItem>
        ))}
        {uploading.map((name, i) => (
          <ListItem key={`${name}-${i}`}
            divider
            disableGutters>
            <ListItemText primary={name}
              secondary={<LinearProgress aria-label={`Uploading ${name}`} />}
              slotProps={{ secondary: { component: 'div' } }} />
          </ListItem>
        ))}
      </List>
      <ConfirmDeleteDialog open={deleting !== null}
        title="Delete font?"
        description={deleting ? `"${deleting.name}" will be permanently deleted.${stillUsed}` : ''}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await deleteFont({ projectId, id: deleting.id }).unwrap()
          notify(`${deleting.name} has been deleted`)
        }} />
    </Box>
  )
}
