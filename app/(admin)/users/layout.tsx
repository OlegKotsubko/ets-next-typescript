import { SignedIn } from '@/components/admin/access/SignedIn'

export default function UsersLayout({ children }: { children: React.ReactNode }) {
  return <SignedIn>
    {children}
  </SignedIn>
}
