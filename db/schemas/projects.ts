import { z } from 'zod'

// Optional status filter for GET /api/projects.
export const projectStatus = z.enum(['draft', 'upcoming', 'ongoing', 'ended'])
export type ProjectStatus = z.infer<typeof projectStatus>

// Tournaments are authored in-app (create/edit/delete from the gallery; edit
// also from the Data overview). `logoUrl` is an upload URL (may be a relative
// /media path, so not `.url()`); null clears it.
export const createProjectSchema = z.object({
  title: z.string().min(1).max(200),
  status: projectStatus.default('draft'),
  overlayPacks: z.array(z.string()).default([]),
  logoUrl: z.string().min(1).max(2048).nullable().optional(),
})
export const updateProjectSchema = createProjectSchema.partial()
export type CreateProjectInput = z.infer<typeof createProjectSchema>
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>
