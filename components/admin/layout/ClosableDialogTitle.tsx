import type { ReactNode } from 'react'
import { Box, DialogTitle, IconButton, type SxProps, type Theme } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'

/** A dialog's title with a cross in the corner. The cross sits outside the heading, so it is not read as part of the dialog's name. */
export function ClosableDialogTitle({
  children, onClose, disabled = false, sx,
}: {
  children: ReactNode
  onClose: () => void
  /** While an action is running that closing would not stop. */
  disabled?: boolean
  sx?: SxProps<Theme>
}) {
  return (
    <Box sx={{ position: 'relative', flexShrink: 0 }}>
      <DialogTitle sx={[{ pr: 7 }, ...(Array.isArray(sx) ? sx : [sx])]}>
        {children}
      </DialogTitle>
      <IconButton aria-label="Close"
        onClick={onClose}
        disabled={disabled}
        sx={{ position: 'absolute', right: 12, top: 12 }}>
        <CloseIcon />
      </IconButton>
    </Box>
  )
}
