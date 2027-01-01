import { NoAccess } from '@/components/admin/access/NoAccess'
import { mayOpen } from '@/lib/access/page'

export default async function RundownsLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  return await mayOpen('rundowns', (await params).projectId) ? children : <NoAccess />
}
