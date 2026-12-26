import Link from 'next/link'
import { Box, Card, Typography } from '@mui/material'
import type { Project } from '@/store/apis/projectsApi'
import { TournamentLogo } from './TournamentLogo'
import { PackBadges } from './PackBadges'

// Etalon STATUS_COLOR (`ets-react-poc` constants/constants.js).
export const STATUS_COLOR: Record<Project['status'], string> = {
  draft: '#FA8355',
  ended: '#79797E',
  upcoming: '#55D2FA',
  ongoing: '#55FAA1',
}

// Port of etalon ProjectCard (minus the favourite star): a shark card sitting
// on a status-colored backing, a 4px rail with a status tick, the logo tile and
// id up top, the title at the bottom. Hover lifts it up-left and lightens it.
export function ProjectCard({ project }: { project: Project }) {
  const statusColor = STATUS_COLOR[project.status] ?? STATUS_COLOR.ended
  return (
    <Box component={Link}
      href={`/projects/${project.id}`}
      aria-label={project.title}
      sx={{
        display: 'block',
        height: '100%',
        bgcolor: statusColor,
        borderRadius: 1,
        boxShadow: '0 4px 8px 0 rgba(0, 0, 0, 0.3)',
        color: 'inherit',
        textDecoration: 'none',
      }}>
      <Card elevation={0}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 2,
          position: 'relative',
          p: 2,
          height: '100%',
          minHeight: 190,
          bgcolor: 'background.shark',
          transition: (t) => t.transitions.create(['transform', 'background-color']),
          '&:hover': {
            transform: 'translate(-4px, -4px)',
            bgcolor: 'background.neutral',
            '& .rail': { bgcolor: 'background.paper' },
            '& .picture': { bgcolor: 'background.shark' },
          },
        }}>
        <Box className="rail"
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            height: '100%',
            width: 4,
            borderRadius: '2px 0 0 2px',
            bgcolor: 'background.neutral',
            transition: (t) => t.transitions.create(['background-color']),
          }}>
          <Box sx={{
            position: 'absolute', top: 20, width: 2, height: 24, bgcolor: statusColor,
          }} />
        </Box>
        <Box>
          <Box className="picture"
            sx={{
              width: 60,
              height: 60,
              p: 1,
              borderRadius: '2px',
              bgcolor: 'background.neutral',
              transition: (t) => t.transitions.create(['background-color']),
              '& .MuiAvatar-root': { width: '100%', height: '100%', bgcolor: 'transparent', p: 0 },
            }}>
            <TournamentLogo title={project.title}
              logoUrl={project.logoUrl}
              size={44} />
          </Box>
          <Typography variant="caption"
            color="text.secondary">
            {project.id}
          </Typography>
        </Box>
        <Box sx={{
          display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', minHeight: 90,
        }}>
          <Typography variant="caption"
            color="text.secondary"
            sx={{ mb: 0.5, lineHeight: 1.2, textTransform: 'capitalize' }}>
            {project.status}
          </Typography>
          <Typography variant="body2"
            sx={{ pr: project.overlayPacks.length * 4.5 }}>
            {project.title}
          </Typography>
        </Box>
        <PackBadges packs={project.overlayPacks} />
      </Card>
    </Box>
  )
}
