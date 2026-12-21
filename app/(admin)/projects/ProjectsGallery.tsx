'use client'
import { useState } from 'react'
import Link from 'next/link'
import {
  Box, Typography, Card, CardActionArea, CardContent,
  IconButton, Chip, ToggleButtonGroup, ToggleButton, Alert, Button,
} from '@mui/material'
import Grid from '@mui/material/Grid2'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import AddIcon from '@mui/icons-material/Add'
import {
  useListProjectsQuery,
  useCreateProjectMutation, useUpdateProjectMutation, useDeleteProjectMutation,
  type Project,
} from '@/store/apis/projectsApi'
import { TournamentLogo } from '@/components/admin/projects/TournamentLogo'
import { TournamentFormDialog, type TournamentFormValues } from '@/components/admin/projects/TournamentFormDialog'

const STATUSES = ['all', 'draft', 'upcoming', 'ongoing', 'ended'] as const
type StatusFilter = (typeof STATUSES)[number]

export default function ProjectsGallery() {
  const [status, setStatus] = useState<StatusFilter>('all')
  const { data: projects = [], isError } = useListProjectsQuery(
    status === 'all' ? undefined : { status },
  )
  const [createProject] = useCreateProjectMutation()
  const [updateProject] = useUpdateProjectMutation()
  const [deleteProject] = useDeleteProjectMutation()

  // null = closed; { } = create; { id, … } = edit
  const [editing, setEditing] = useState<{ id?: number; initial?: TournamentFormValues } | null>(null)

  async function submitForm(data: TournamentFormValues) {
    if (editing?.id != null) await updateProject({ projectId: editing.id, data })
    else await createProject(data)
    setEditing(null)
  }

  function removeProject(p: Project) {
     
    if (window.confirm(`Delete tournament "${p.title}"? This removes its rundowns and data.`)) {
      deleteProject({ projectId: p.id })
    }
  }

  return (
    <Box sx={{ p: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">
          Tournaments
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          <Button variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setEditing({})}>
            Add tournament
          </Button>
        </Box>
      </Box>

      <ToggleButtonGroup value={status}
        exclusive
        size="small"
        onChange={(_e, v) => v && setStatus(v)}
        sx={{ mb: 3 }}>
        {STATUSES.map((s) => (
          <ToggleButton key={s}
            value={s}
            sx={{ textTransform: 'capitalize' }}>
            {s}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      {isError && (
        <Alert severity="error"
          sx={{ mb: 2 }}>
          Failed to load tournaments — please refresh.
        </Alert>
      )}

      {!isError && projects.length === 0 && (
        <Typography color="text.secondary">
          No tournaments match this filter.
        </Typography>
      )}

      <Grid container
        spacing={2}>
        {projects.map((p) => (
          <Grid key={p.id}
            size={{ xs: 12, sm: 6, md: 4 }}>
            <Card>
              <CardActionArea component={Link}
                href={`/projects/${p.id}/data`}>
                <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                  <TournamentLogo title={p.title}
                    logoUrl={p.logoUrl}
                    size={64} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h6">
                      {p.title}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5, mt: 1, flexWrap: 'wrap' }}>
                      <Chip size="small"
                        label={p.status}
                        sx={{ textTransform: 'capitalize' }} />
                      {p.overlayPacks.map((pack) => (
                        <Chip key={pack}
                          size="small"
                          variant="outlined"
                          label={pack} />
                      ))}
                    </Box>
                  </Box>
                </CardContent>
              </CardActionArea>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', px: 1, pb: 1 }}>
                <IconButton size="small"
                  aria-label="Edit"
                  onClick={() => setEditing({ id: p.id, initial: { title: p.title, status: p.status, overlayPacks: p.overlayPacks } })}>
                  <EditIcon fontSize="small" />
                </IconButton>
                <IconButton size="small"
                  aria-label="Delete"
                  color="error"
                  onClick={() => removeProject(p)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {editing && (
        <TournamentFormDialog open
          initial={editing.initial}
          onClose={() => setEditing(null)}
          onSubmit={submitForm} />
      )}
    </Box>
  )
}
