'use client'
import { use } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Alert, Box, List, ListItemButton, ListItemText, Skeleton, Typography,
} from '@mui/material'
import { useCan } from '@/components/admin/access/RolesContext'
import { PageHeader } from '@/components/admin/crud/PageHeader'
import { TournamentSettingsForm } from '@/components/admin/projects/TournamentSettingsForm'
import { DATA_SECTIONS } from '@/lib/dataSections'
import { useDeleteProjectMutation, useGetProjectQuery, useUpdateProjectMutation } from '@/store/apis/projectsApi'

// What a data operator gets instead of the tournament's own settings. It also
// stands in for the sidebar, which phones do not show.
function DataSectionLinks({ projectId }: { projectId: string }) {
  return (
    <List component="nav"
      aria-label="Sections">
      {DATA_SECTIONS.map((s) => (
        <ListItemButton key={s.slug}
          component={Link}
          href={`/projects/${projectId}/data/${s.slug}`}>
          <ListItemText primary={s.label}
            secondary={s.description} />
        </ListItemButton>
      ))}
    </List>
  )
}

export default function DataHubPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params)
  const { data: project, isError } = useGetProjectQuery(projectId)
  const [updateProject] = useUpdateProjectMutation()
  const [deleteProject] = useDeleteProjectMutation()
  const router = useRouter()
  const isAdmin = useCan()('admin')

  if (!isAdmin) {
    return (
      <>
        <PageHeader title="Data"
          entity="" />
        <DataSectionLinks projectId={projectId} />
      </>
    )
  }

  return (
    <>
      <PageHeader title="Data"
        entity="" />

      <Box component="section"
        aria-labelledby="tournament-settings-heading"
        sx={{ mb: 4 }}>
        <Typography id="tournament-settings-heading"
          variant="h6"
          sx={{ fontWeight: 700, mb: 2 }}>
          Tournament
        </Typography>
        {isError ? (
          <Alert severity="error">
            Failed to load the tournament — please refresh.
          </Alert>
        ) : project ? (
          // Keyed by id so switching tournaments re-seeds the form.
          <TournamentSettingsForm key={project.id}
            initial={{ title: project.title, status: project.status, overlayPacks: project.overlayPacks }}
            onSubmit={(data) => updateProject({ projectId: project.id, data }).unwrap()}
            onDelete={async () => {
              await deleteProject({ projectId: project.id }).unwrap()
              router.push('/projects')
            }} />
        ) : (
          <Skeleton variant="rounded"
            height={88} />
        )}
      </Box>
    </>
  )
}
