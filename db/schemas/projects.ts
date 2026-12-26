import { z } from 'zod'

// Optional status filter for GET /api/projects.
export const projectStatus = z.enum(['draft', 'upcoming', 'ongoing', 'ended'])
export type ProjectStatus = z.infer<typeof projectStatus>

// Tournaments are authored in-app (create/edit/delete from the gallery; edit
// also from the Data overview).
// A tournament has no logo of its own: its pack's logo stands in (see TournamentLogo).
export const createProjectSchema = z.object({
  title: z.string().min(1).max(200),
  status: projectStatus.default('draft'),
  overlayPacks: z.array(z.string()).default([]),
})
export const updateProjectSchema = createProjectSchema.partial()
export type CreateProjectInput = z.infer<typeof createProjectSchema>
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>
