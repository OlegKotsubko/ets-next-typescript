'use client'
import type { ReactNode } from 'react'
import { Box, Card, IconButton, Typography } from '@mui/material'
import type { IconButtonProps } from '@mui/material'
import type { Theme } from '@mui/material/styles'

// Etalon UI primitives used across the controller (`components/UI/*`).

/** Etalon CustomWidgetButton: the 72×72 square button on every controller card. */
export function WidgetButton({
  isActive = false, activeColor, defaultColor = 'background.neutral', sx, children, ...props
}: Omit<IconButtonProps, 'color'> & {
  isActive?: boolean
  activeColor?: string
  defaultColor?: string
}) {
  const bg = isActive && activeColor ? activeColor : defaultColor
  return (
    <IconButton {...props}
      sx={{
        width: 72,
        height: 72,
        flexShrink: 0,
        borderRadius: '4px',
        bgcolor: bg,
        color: 'text.primary',
        transition: 'opacity 0.3s ease',
        '&:hover': { bgcolor: bg, opacity: 0.7 },
        '&.Mui-disabled': { bgcolor: bg, opacity: 0.4 },
        ...sx,
      }}>
      {children}
    </IconButton>
  )
}

/** Etalon CustomListItem: a tiny elevated icon tile followed by an uppercase caption. */
export function MetaItem({ text, children, size = 16 }: { text: string; children: ReactNode; size?: number }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      <Card elevation={5}
        sx={{
          width: size,
          height: size,
          p: '2px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '2px',
          fontSize: 12,
          '& svg': { fontSize: 12 },
        }}>
        {children}
      </Card>
      <Typography variant="caption"
        color="text.secondary">
        {text.toUpperCase()}
      </Typography>
    </Box>
  )
}

/** Etalon's thin dark scrollbar, shared by every scrolling controller panel. */
export const scrollSx = {
  overflowY: 'auto',
  scrollbarWidth: 'thin',
  scrollbarColor: (t: Theme) => `${t.palette.background.neutral} ${t.palette.background.shark}`,
} as const

/** Etalon panel header: bold h6 on a `paper` strip. */
export function PanelHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Card elevation={0}
      square
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0,
        bgcolor: 'background.paper',
        px: 2,
        py: 0.7,
        minHeight: 48,
      }}>
      <Typography variant="h6"
        fontWeight="bold">
        {title}
      </Typography>
      {children}
    </Card>
  )
}
