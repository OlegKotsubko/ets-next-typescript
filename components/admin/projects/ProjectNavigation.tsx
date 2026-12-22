'use client'
import Link from 'next/link'
import { Box, Card, Tooltip, Typography } from '@mui/material'
import { STATUS_COLOR } from './ProjectCard'

type Tile = { label: string; color: string; href?: string }

// Port of etalon pages/navigation/Navigation.js — the workspace picker you land
// on after entering a project. The monolith adds a Data tile (the etalon kept
// entity data in a separate backoffice). MIDI and Bluetooth have no routes yet.
export function ProjectNavigation({ projectId }: { projectId: string }) {
  const tiles: Tile[] = [
    { label: 'Data', color: '#5566FA', href: `/projects/${projectId}/data` },
    { label: 'Overlays', color: '#55D2FA', href: `/projects/${projectId}/rundowns` },
    { label: 'MIDI', color: STATUS_COLOR.draft },
    { label: 'Bluetooth', color: STATUS_COLOR.ongoing },
  ]

  return (
    <Box sx={{
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 5,
      pt: 14,
      px: 2,
      pb: 4,
    }}>
      {tiles.map((t) => <NavTile key={t.label}
        tile={t} />)}
    </Box>
  )
}

function NavTile({ tile }: { tile: Tile }) {
  const card = (
    <Card sx={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      position: 'relative',
      width: 360,
      maxWidth: 'calc(100vw - 32px)',
      height: 280,
      p: 3,
      bgcolor: 'background.paper',
      opacity: tile.href ? 1 : 0.5,
      transition: (th) => th.transitions.create(['transform', 'background-color']),
      ...(tile.href ? {
        '&:hover': { transform: 'translate(-4px, -4px)', bgcolor: 'background.neutral' },
      } : {}),
    }}>
      <Box sx={{
        position: 'absolute', top: 0, left: 0, width: 4, height: '100%', bgcolor: tile.color,
      }} />
      <Typography variant="h3">
        {tile.label}
      </Typography>
    </Card>
  )

  if (!tile.href) {
    return (
      <Tooltip title="Not built yet">
        <Box aria-disabled="true"
          aria-label={`${tile.label} (not built yet)`}>
          {card}
        </Box>
      </Tooltip>
    )
  }
  return (
    <Box component={Link}
      href={tile.href}
      sx={{ color: 'inherit', textDecoration: 'none' }}>
      {card}
    </Box>
  )
}
