'use client'
import { use } from 'react'
import { ProjectNavigation } from '@/components/admin/projects/ProjectNavigation'

// The project landing page: the etalon's Navigation workspace picker.
export default function ProjectNavigationPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params)
  return <ProjectNavigation projectId={projectId} />
}
