'use client'
import { use } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Alert, Box, Card, CardActionArea, CardContent, Skeleton, Typography,
} from '@mui/material'
import Grid from '@mui/material/Grid2'
import { DATA_SECTIONS } from '@/lib/dataSections'
import { PageHeader } from '@/components/admin/crud/PageHeader'
import { TournamentSettingsForm } from '@/components/admin/projects/TournamentSettingsForm'
import { useDeleteProjectMutation, useGetProjectQuery, useUpdateProjectMutation } from '@/store/apis/projectsApi'

// Etalon card accents (primary, warning, success, secondary), cycled.
const ACCENTS = ['primary.main', 'warning.main', 'success.main', 'secondary.main'] as const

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
            projectId={projectId}
            initial={{ title: project.title, status: project.status, overlayPacks: project.overlayPacks, logoUrl: project.logoUrl }}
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

      <Typography variant="h6"
        sx={{ fontWeight: 700, mb: 2 }}>
        Sections
      </Typography>
      <Grid container
        spacing={2}>
        {DATA_SECTIONS.map((s, i) => (
          <Grid key={s.slug}
            size={{ xs: 12, sm: 6, md: 4 }}>
            <Card variant="outlined"
              sx={{
                height: '100%',
                bgcolor: 'background.shark',
                borderLeft: 4,
                borderLeftColor: ACCENTS[i % ACCENTS.length],
              }}>
              <CardActionArea component={Link}
                href={`/projects/${projectId}/data/${s.slug}`}
                sx={{ height: '100%' }}>
                <CardContent>
                  <Typography variant="h6"
                    sx={{ fontWeight: 700 }}>
                    {s.label}
                  </Typography>
                  <Typography variant="body2"
                    color="text.secondary">
                    {s.description}
                  </Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>
    </>
  )
}
