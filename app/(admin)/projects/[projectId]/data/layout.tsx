import { NoAccess } from '@/components/admin/access/NoAccess'
import { DataShell } from '@/components/admin/layout/DataShell'
import { mayOpen } from '@/lib/access/page'

export default async function DataLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  if (!await mayOpen('data', projectId)) return <NoAccess />
  return <DataShell projectId={projectId}>
    {children}
  </DataShell>
}
