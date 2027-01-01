import { notFound } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { NoAccess } from '@/components/admin/access/NoAccess'
import { db } from '@/db'
import { projects } from '@/db/schema'
import { mayOpen } from '@/lib/access/page'

// Only for people who work in this tournament; each area below checks the role
// (proxy.ts only checks cookie presence). The tournament title and workspace
// tabs live in AppHeader.
export default async function ProjectWorkspaceLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  if (!await mayOpen('member', projectId)) return <NoAccess />
  const [project] = await db.select({ id: projects.id }).from(projects)
    .where(eq(projects.id, Number(projectId)))
  if (!project) notFound()

  return children
}
