import { NoAccess } from '@/components/admin/access/NoAccess'
import { UsersManager } from '@/components/admin/users/UsersManager'
import { pageUser } from '@/lib/access/page'
import { can } from '@/lib/access/roles'

export default async function UsersPage() {
  const user = await pageUser()
  return can(user.roles, 'admin') ? <UsersManager myId={user.id} /> : <NoAccess />
}
