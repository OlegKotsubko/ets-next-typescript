'use client'
import { useState } from 'react'
import { Alert, Box, Button, Typography } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { useListProjectsQuery, useCreateProjectMutation } from '@/store/apis/projectsApi'
import { useCan } from '@/components/admin/access/RolesContext'
import { ProjectCard } from '@/components/admin/projects/ProjectCard'
import { TournamentFormDialog, type TournamentFormValues } from '@/components/admin/projects/TournamentFormDialog'

// Port of etalon Projects / ProjectsWrapper, without the favourites rail and
// the status filter: the "Projects" title with an Add button over the
// auto-filling card grid. Editing a tournament lives on its Data page.
export default function ProjectsGallery() {
  const canAdd = useCan()('admin')
  const { data: projects = [], isLoading, isError } = useListProjectsQuery()
  const [createProject] = useCreateProjectMutation()
  const [adding, setAdding] = useState(false)

  async function create(data: TournamentFormValues) {
    await createProject(data)
    setAdding(false)
  }

  return (
    <Box sx={{ maxWidth: 1416, mx: 'auto', p: 4 }}>
      <Box sx={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 2,
      }}>
        <Typography variant="h4"
          gutterBottom>
          Projects
        </Typography>
        {canAdd ? (
          <Button variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setAdding(true)}>
            Add project
          </Button>
        ) : null}
      </Box>

      {isError ? (
        <Alert severity="error"
          sx={{ mb: 2 }}>
          Failed to load projects — please refresh.
        </Alert>
      ) : null}
      {!isError && !isLoading && projects.length === 0 ? (
        <Typography color="text.secondary">
          {canAdd ? 'No projects yet — add one.' : 'No tournaments are assigned to you yet. Ask a superadmin to add you to one.'}
        </Typography>
      ) : null}

      <Box sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
        gap: 3,
      }}>
        {projects.map((p) => (
          <ProjectCard key={p.id}
            project={p} />
        ))}
      </Box>

      {adding ? (
        <TournamentFormDialog open
          onClose={() => setAdding(false)}
          onSubmit={create} />
      ) : null}
    </Box>
  )
}
