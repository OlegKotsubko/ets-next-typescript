import { notFound } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { projects } from '@/db/schema'

// The session is checked by the parent /projects layout (proxy.ts only checks
// cookie presence). The tournament title and workspace tabs live in AppHeader.
export default async function ProjectWorkspaceLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const [project] = await db.select({ id: projects.id }).from(projects)
    .where(eq(projects.id, Number(projectId)))
  if (!project) notFound()

  return children
}
