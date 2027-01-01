import { cache } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getUser, worksIn, type AppUser } from './authorize'
import { can, type Area } from './roles'

// Several nested layouts ask for the user; one read serves the whole page.
const currentUser = cache(async () => getUser(await headers()))

/** The signed-in user; anyone else goes to the login page. */
export async function pageUser(): Promise<AppUser> {
  return await currentUser() ?? redirect('/login')
}

/** Whether to show a page (else render <NoAccess />). Pass the tournament where there is one. */
export async function mayOpen(area: Area, projectId: string): Promise<boolean> {
  const user = await pageUser()
  return can(user.roles, area) && worksIn(user, projectId)
}
