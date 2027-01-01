import { SignedIn } from '@/components/admin/access/SignedIn'

export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  return <SignedIn>
    {children}
  </SignedIn>
}
