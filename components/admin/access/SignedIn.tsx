import type { ReactNode } from 'react'
import { AppHeader } from '@/components/admin/layout/AppHeader'
import { pageUser } from '@/lib/access/page'
import { RolesProvider } from './RolesContext'

/** The app chrome around every signed-in page. */
export async function SignedIn({ children }: { children: ReactNode }) {
  const user = await pageUser()
  return (
    <RolesProvider roles={user.roles}>
      <AppHeader userLabel={user.name || user.email} />
      {children}
    </RolesProvider>
  )
}
