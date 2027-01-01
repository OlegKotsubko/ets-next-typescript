import { NoAccess } from '@/components/admin/access/NoAccess'
import { mayOpen } from '@/lib/access/page'

export default async function MidiLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  return await mayOpen('midi', (await params).projectId) ? children : <NoAccess />
}
