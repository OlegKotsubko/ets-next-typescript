'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useRouter } from 'next/navigation'
import {
  AppBar, Avatar, Box, Divider, IconButton, ListItemIcon, Menu, MenuItem,
  Tab, Tabs, Tooltip, Typography,
} from '@mui/material'
import ImageIcon from '@mui/icons-material/Image'
import LogoutIcon from '@mui/icons-material/Logout'
import { HEADER_HEIGHT } from '@/lib/theme'
import { signOut } from '@/lib/auth-client'
import { useGetProjectQuery } from '@/store/apis/projectsApi'
import { useGetRundownQuery } from '@/store/apis/rundownsApi'
import { TournamentLogo } from '@/components/admin/projects/TournamentLogo'

function initials(text: string): string {
  return text.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
}

const tileSx = {
  width: 40,
  height: 40,
  borderRadius: '2px',
  bgcolor: 'background.paper',
  color: 'text.primary',
  fontSize: 16,
  fontWeight: 700,
} as const

export function AppHeader({ userLabel }: { userLabel: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const { projectId, rundownId } = useParams<{ projectId?: string; rundownId?: string }>()
  const { data: project } = useGetProjectQuery(projectId ?? '', { skip: !projectId })
  const { data: rundown } = useGetRundownQuery(
    { projectId: projectId ?? '', id: Number(rundownId) },
    { skip: !projectId || !rundownId },
  )
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)

  const dataHref = projectId ? `/projects/${projectId}/data` : ''
  const overlaysHref = projectId ? `/projects/${projectId}/rundowns` : ''
  // No tab is selected on the project landing page (/projects/[id]).
  const tab = (overlaysHref && pathname.startsWith(overlaysHref) && overlaysHref)
    || (dataHref && pathname.startsWith(dataHref) && dataHref)
    || false

  return (
    <AppBar position="sticky"
      elevation={1}
      sx={{ bgcolor: 'background.neutral', backgroundImage: 'none' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, height: HEADER_HEIGHT, px: 1 }}>
        <Box component={Link}
          href="/projects"
          aria-label="Tournaments"
          sx={{
            width: 48,
            height: 48,
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            borderRadius: '2px',
            background: 'linear-gradient(135deg, #55FAA1 0%, #5566FA 55%, #E94B8A 100%)',
          }}>
          <Box component="img"
            src="/logo-mark.svg"
            alt=""
            sx={{ width: 30, height: 'auto' }} />
        </Box>

        {projectId && (
          <>
            <Tabs value={tab}
              sx={{ ml: 2, minHeight: HEADER_HEIGHT, '& .MuiTab-root': { minHeight: HEADER_HEIGHT } }}>
              <Tab label="Data"
                value={dataHref}
                component={Link}
                href={dataHref} />
              <Tab label="Overlays"
                value={overlaysHref}
                component={Link}
                href={overlaysHref} />
              <Tab label="MIDI"
                value="midi"
                disabled />
              <Tab label="Bluetooth"
                value="bluetooth"
                disabled />
            </Tabs>
          </>
        )}

        {projectId && rundown && (
          <Box component={Link}
            href={`/projects/${projectId}/rundowns/${rundown.id}`}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              ml: 2,
              minWidth: 0,
              color: 'text.primary',
              textDecoration: 'underline',
              '&:hover': { textDecoration: 'none' },
            }}>
            <Avatar variant="square"
              sx={tileSx}>
              <ImageIcon />
            </Avatar>
            <Typography variant="subtitle1"
              noWrap
              sx={{ maxWidth: 220 }}>
              {rundown.name}
            </Typography>
          </Box>
        )}

        <Box sx={{ flex: 1 }} />

        {project && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, minWidth: 0 }}>
            <TournamentLogo title={project.title}
              logoUrl={project.logoUrl} />
            <Typography variant="subtitle1"
              sx={{
                width: 180,
                lineHeight: 1.2,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}>
              {project.title}
            </Typography>
          </Box>
        )}

        <Tooltip title={userLabel}>
          <IconButton onClick={(e) => setMenuAnchor(e.currentTarget)}
            aria-label="Account menu"
            sx={{ borderRadius: '2px' }}>
            <Avatar variant="square"
              sx={{ ...tileSx, bgcolor: 'secondary.main', color: 'common.white' }}>
              {initials(userLabel)}
            </Avatar>
          </IconButton>
        </Tooltip>
        <Menu anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => setMenuAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
          <MenuItem disabled>
            <Typography variant="body2">
              {userLabel}
            </Typography>
          </MenuItem>
          <Divider />
          <MenuItem onClick={() => signOut().then(() => router.push('/login'))}>
            <ListItemIcon>
              <LogoutIcon fontSize="small" />
            </ListItemIcon>
            Log out
          </MenuItem>
        </Menu>
      </Box>
    </AppBar>
  )
}
