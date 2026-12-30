'use client'
import { use } from 'react'
import { CrudPage } from '@/components/admin/crud/CrudPage'
import { sponsorsApi } from '@/store/apis/sponsorsApi'
import { sponsorsEntityDef } from '@/lib/entities/sponsors'

// A layout, not a page, so the table keeps its page, sorting and search while
// a record is open at ./[id]. CrudPage picks table or form from that param.
export default function SponsorsLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params)
  return (
    <>
      <CrudPage projectId={projectId}
        entityDef={sponsorsEntityDef}
        api={sponsorsApi} />
      {children}
    </>
  )
}
