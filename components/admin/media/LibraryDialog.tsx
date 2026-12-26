'use client'
import {
  Box, ButtonBase, Dialog, DialogContent, DialogTitle, IconButton, Typography,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import { MediaPreview } from './MediaPreview'
import type { LibraryItem, MediaKind } from './types'

function fileName(url: string) {
  return url.split('/').pop() || url
}

/**
 * The project's saved files as a grid; click one to pick it. A file that is
 * already saved in the field but no longer in the library (its row was
 * deleted) is listed as "(current)", so opening and saving never drops it.
 */
export function LibraryDialog({
  open, title, kind, items, current, onPick, onClose,
}: {
  open: boolean
  title: string
  kind: MediaKind | 'any'
  items: LibraryItem[]
  current: string | null
  onPick: (item: LibraryItem) => void
  onClose: () => void
}) {
  const listed = current === null || items.some((i) => i.url === current)
  const shown = listed ? items : [...items, { name: `${fileName(current)} (current)`, url: current }]

  return (
    <Dialog open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md">
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {title}
        <IconButton aria-label="Close library"
          edge="end"
          onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {shown.length === 0 && (
          <Typography color="text.secondary">
            Nothing in the library yet. Add files under Data → Assets or Videos.
          </Typography>
        )}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 2, pt: 1 }}>
          {shown.map((item) => (
            <ButtonBase key={item.url}
              onClick={() => onPick(item)}
              sx={{
                flexDirection: 'column', alignItems: 'stretch', gap: 0.5, textAlign: 'left',
              }}>
              <Box sx={{
                aspectRatio: '16 / 9', overflow: 'hidden', borderRadius: 1, '& > *': { width: '100%', height: '100%' },
              }}>
                <MediaPreview url={item.url}
                  kind={kind}
                  label=""
                  shape="wide" />
              </Box>
              <Typography variant="caption"
                noWrap>
                {item.name}
              </Typography>
            </ButtonBase>
          ))}
        </Box>
      </DialogContent>
    </Dialog>
  )
}
