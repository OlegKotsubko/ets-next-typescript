import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { AppHeader } from '@/components/admin/layout/AppHeader'

// The app chrome for every signed-in page under /projects.
export default async function ProjectsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) redirect('/login')

  return (
    <>
      <AppHeader userLabel={session.user.name || session.user.email} />
      {children}
    </>
  )
}
