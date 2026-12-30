'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Box, Breadcrumbs, Link as MuiLink, List, ListItemButton, ListItemText, ListSubheader, Typography,
} from '@mui/material'
import NavigateNextIcon from '@mui/icons-material/NavigateNext'
import { useGetProjectQuery } from '@/store/apis/projectsApi'
import { DATA_SECTIONS, dataSectionLabel } from '@/lib/dataSections'
import { HEADER_HEIGHT } from '@/lib/theme'

const SIDEBAR_WIDTH = 240

// Shared frame for every /projects/[projectId]/data/* page, after the
// react-backoffice BaseLayout: a section sidebar on the left; breadcrumbs
// above a padded paper surface on the right.
export function DataShell({ projectId, children }: { projectId: string; children: React.ReactNode }) {
  const pathname = usePathname()
  const { data: project } = useGetProjectQuery(projectId)
  const dataHref = `/projects/${projectId}/data`
  const [slug, record] = pathname.slice(dataHref.length + 1).split('/')
  const sectionLabel = dataSectionLabel(slug)

  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
      <Box component="nav"
        aria-label="Data sections"
        sx={{
          display: { xs: 'none', md: 'block' },
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
          position: 'sticky',
          top: HEADER_HEIGHT,
          height: `calc(100vh - ${HEADER_HEIGHT}px)`,
          overflowY: 'auto',
          bgcolor: 'background.shark',
          borderRight: 1,
          borderColor: 'divider',
        }}>
        <List subheader={(
          <ListSubheader sx={{ bgcolor: 'transparent', lineHeight: '48px' }}>
            Data
          </ListSubheader>
        )}>
          <ListItemButton component={Link}
            href={dataHref}
            selected={!sectionLabel}>
            <ListItemText primary="Overview" />
          </ListItemButton>
          {DATA_SECTIONS.map((s) => (
            <ListItemButton key={s.slug}
              component={Link}
              href={`${dataHref}/${s.slug}`}
              selected={s.slug === slug}>
              <ListItemText primary={s.label} />
            </ListItemButton>
          ))}
        </List>
      </Box>

      <Box component="main"
        sx={{ flex: 1, minWidth: 0, p: 3 }}>
        <Box sx={{ maxWidth: 1536, mx: 'auto' }}>
          <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />}
            aria-label="breadcrumb"
            sx={{ mb: 3, ml: 1 }}>
            <MuiLink component={Link}
              href="/projects"
              underline="hover"
              color="text.secondary">
              Tournaments
            </MuiLink>
            <Typography color="text.secondary">
              {project?.title ?? '…'}
            </Typography>
            {sectionLabel ? (
              <MuiLink component={Link}
                href={dataHref}
                underline="hover"
                color="text.secondary">
                Data
              </MuiLink>
            ) : (
              <Typography color="text.primary"
                aria-current="page">
                Data
              </Typography>
            )}
            {sectionLabel && record && (
              <MuiLink component={Link}
                href={`${dataHref}/${slug}`}
                underline="hover"
                color="text.secondary">
                {sectionLabel}
              </MuiLink>
            )}
            {sectionLabel && (
              <Typography color="text.primary"
                aria-current="page">
                {record ? (record === 'new' ? 'New' : `#${record}`) : sectionLabel}
              </Typography>
            )}
          </Breadcrumbs>
          <Box sx={{
            bgcolor: 'background.paper',
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            p: { xs: 2, md: 3 },
          }}>
            {children}
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
