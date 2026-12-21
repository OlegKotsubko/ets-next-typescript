import { DataShell } from '@/components/admin/layout/DataShell'

export default async function DataLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  return <DataShell projectId={projectId}>
    {children}
  </DataShell>
}
