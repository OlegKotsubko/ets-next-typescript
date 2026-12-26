'use client'
import { use } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, Box, Skeleton, Typography } from '@mui/material'
import { PageHeader } from '@/components/admin/crud/PageHeader'
import { TournamentSettingsForm } from '@/components/admin/projects/TournamentSettingsForm'
import { useDeleteProjectMutation, useGetProjectQuery, useUpdateProjectMutation } from '@/store/apis/projectsApi'

export default function DataHubPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params)
  const { data: project, isError } = useGetProjectQuery(projectId)
  const [updateProject] = useUpdateProjectMutation()
  const [deleteProject] = useDeleteProjectMutation()
  const router = useRouter()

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
