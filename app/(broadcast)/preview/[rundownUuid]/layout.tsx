import { BroadcastTheme } from '@/components/broadcast/BroadcastTheme'

export default async function Layout({ children, params }: {
  children: React.ReactNode
  params: Promise<{ rundownUuid: string }>
}) {
  const { rundownUuid } = await params
  return (
    <>
      <BroadcastTheme rundownUuid={rundownUuid} />
      {children}
    </>
  )
}
