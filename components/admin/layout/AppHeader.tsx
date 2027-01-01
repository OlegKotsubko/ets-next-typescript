'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'
import {
  AppBar, Avatar, Box, Divider, IconButton, ListItemIcon, Menu, MenuItem,
  Tab, Tabs, Tooltip, Typography,
} from '@mui/material'
import ImageIcon from '@mui/icons-material/Image'
import GroupIcon from '@mui/icons-material/Group'
import KeyIcon from '@mui/icons-material/Key'
import LogoutIcon from '@mui/icons-material/Logout'
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined'
import { HEADER_HEIGHT } from '@/lib/theme'
import { signOut } from '@/lib/auth-client'
import { useGetProjectQuery } from '@/store/apis/projectsApi'
import { useGetRundownQuery } from '@/store/apis/rundownsApi'
import { TournamentLogo } from '@/components/admin/projects/TournamentLogo'
import { FileManagerDialog } from '@/components/admin/files/FileManagerDialog'
import { useCan } from '@/components/admin/access/RolesContext'
import { ChangePasswordDialog } from './ChangePasswordDialog'
import { BrandLogo } from './BrandLogo'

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
  const can = useCan()
  const { projectId, rundownId } = useParams<{ projectId?: string; rundownId?: string }>()
  const { data: project } = useGetProjectQuery(projectId ?? '', { skip: !projectId })
  const { data: rundown } = useGetRundownQuery(
    { projectId: projectId ?? '', id: Number(rundownId) },
    { skip: !projectId || !rundownId },
  )
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [filesOpen, setFilesOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)

  const dataHref = projectId ? `/projects/${projectId}/data` : ''
  const overlaysHref = projectId ? `/projects/${projectId}/rundowns` : ''
  const midiHref = projectId ? `/projects/${projectId}/midi` : ''
  const rundownHref = projectId && rundownId ? `/projects/${projectId}/rundowns/${rundownId}` : ''
  // No tab is selected on the project landing page (/projects/[id]).
  // Areas outside the person's roles stay in view, disabled.
  const tabs = [
    { label: 'Data', href: dataHref, open: can('data') },
    { label: 'Overlays', href: overlaysHref, open: can('rundowns') },
    { label: 'MIDI', href: midiHref, open: can('midi') },
  ]
  const tab = tabs.find(({ href }) => projectId && pathname.startsWith(href))?.href ?? false

  return (
    <AppBar position="sticky"
      elevation={1}
      sx={{ bgcolor: 'background.neutral', backgroundImage: 'none' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, height: HEADER_HEIGHT, px: 1 }}>
        <Box component={Link}
          href="/projects"
          aria-label="Tournaments"
          sx={{ flexShrink: 0, px: 1, textDecoration: 'none' }}>
          <BrandLogo height={26} />
        </Box>

        {projectId && (
          <>
            <Tabs value={tab}
              sx={{ ml: 2, minHeight: HEADER_HEIGHT, '& .MuiTab-root': { minHeight: HEADER_HEIGHT } }}>
              {tabs.map(({ label, href, open }) => (
                <Tab key={label}
                  label={label}
                  value={href}
                  disabled={!open}
                  component={Link}
                  href={href} />
              ))}
            </Tabs>
          </>
        )}

        {/* On the rundown's own page the link would point at itself. */}
        {rundownHref && rundown && pathname !== rundownHref && (
          <Box component={Link}
            href={rundownHref}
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
            {/* Without a picture (or while it cannot load) the icon shows. */}
            <Avatar variant="square"
              src={rundown.image ?? undefined}
              alt=""
              slotProps={{ img: { 'data-testid': 'rundown-image' } as object }}
              sx={{ ...tileSx, '& img': { objectFit: 'contain' } }}>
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

        {projectId && project && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, minWidth: 0 }}>
            <TournamentLogo title={project.title}
              packs={project.overlayPacks} />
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

        {can('admin') ? (
          <Tooltip title="File Management">
            <IconButton onClick={() => setFilesOpen(true)}
              aria-label="File Management"
              sx={{ borderRadius: '2px' }}>
              <Avatar variant="square"
                sx={tileSx}>
                <CloudUploadOutlinedIcon />
              </Avatar>
            </IconButton>
          </Tooltip>
        ) : null}
        <FileManagerDialog open={filesOpen}
          onClose={() => setFilesOpen(false)} />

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
          {can('admin') ? (
            <MenuItem component={Link}
              href="/users"
              onClick={() => setMenuAnchor(null)}>
              <ListItemIcon>
                <GroupIcon fontSize="small" />
              </ListItemIcon>
              Users
            </MenuItem>
          ) : null}
          {can('admin') ? (
            <MenuItem onClick={() => {
              setMenuAnchor(null)
              setPasswordOpen(true)
            }}>
              <ListItemIcon>
                <KeyIcon fontSize="small" />
              </ListItemIcon>
              Change password
            </MenuItem>
          ) : null}
          {/* A full page load: the next person must not see what this one had loaded. */}
          <MenuItem onClick={() => signOut().then(() => window.location.assign('/login'))}>
            <ListItemIcon>
              <LogoutIcon fontSize="small" />
            </ListItemIcon>
            Log out
          </MenuItem>
        </Menu>
        {passwordOpen ? <ChangePasswordDialog onClose={() => setPasswordOpen(false)} /> : null}
      </Box>
    </AppBar>
  )
}
