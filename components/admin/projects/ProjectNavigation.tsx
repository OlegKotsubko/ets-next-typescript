'use client'
import Link from 'next/link'
import { Box, Card, Tooltip, Typography } from '@mui/material'
import { useCan } from '@/components/admin/access/RolesContext'
import type { Area } from '@/lib/access/roles'
import { STATUS_COLOR } from './ProjectCard'

type Tile = { area: Area; label: string; color: string; href: string }

// Port of etalon pages/navigation/Navigation.js — the workspace picker you land
// on after entering a project. The monolith adds a Data tile (the etalon kept
// entity data in a separate backoffice).
export function ProjectNavigation({ projectId }: { projectId: string }) {
  const can = useCan()
  const tiles = [
    { area: 'data', label: 'Data', color: '#5566FA', href: `/projects/${projectId}/data` },
    { area: 'rundowns', label: 'Overlays', color: '#55D2FA', href: `/projects/${projectId}/rundowns` },
    { area: 'midi', label: 'MIDI', color: STATUS_COLOR.draft, href: `/projects/${projectId}/midi` },
  ] satisfies Tile[]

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
        tile={t}
        open={can(t.area)} />)}
    </Box>
  )
}

// A tile outside the person's roles stays in view, but is not a link.
function NavTile({ tile, open }: { tile: Tile; open: boolean }) {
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
      transition: (th) => th.transitions.create(['transform', 'background-color']),
      ...(open
        ? { '&:hover': { transform: 'translate(-4px, -4px)', bgcolor: 'background.neutral' } }
        : { opacity: 0.5 }),
    }}>
      <Box sx={{
        position: 'absolute', top: 0, left: 0, width: 4, height: '100%', bgcolor: tile.color,
      }} />
      <Typography variant="h3">
        {tile.label}
      </Typography>
    </Card>
  )

  if (!open) {
    return (
      <Tooltip title="Your account has no access to this">
        <Box aria-disabled="true"
          aria-label={`${tile.label} (no access)`}
          role="group">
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
