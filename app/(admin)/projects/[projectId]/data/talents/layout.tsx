'use client'
import { use } from 'react'
import { CrudPage } from '@/components/admin/crud/CrudPage'
import { talentsApi } from '@/store/apis/talentsApi'
import { talentsEntityDef } from '@/lib/entities/talents'

// A layout, not a page, so the table keeps its page, sorting and search while
// a record is open at ./[id]. CrudPage picks table or form from that param.
export default function TalentsLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params)
  return (
    <>
      <CrudPage projectId={projectId}
        entityDef={talentsEntityDef}
        api={talentsApi} />
      {children}
    </>
  )
}
