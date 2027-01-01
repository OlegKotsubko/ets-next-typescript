import { NoAccess } from '@/components/admin/access/NoAccess'
import { pageUser } from '@/lib/access/page'
import { findRundown } from '@/lib/access/rundown'

// The editor and the controller of one rundown: its owner's only.
export default async function RundownLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ projectId: string; rundownId: string }> }) {
  const { projectId, rundownId } = await params
  return await findRundown(await pageUser(), projectId, rundownId) ? children : <NoAccess />
}
