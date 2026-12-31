'use client'
import { use } from 'react'
import { MidiWorkspace } from '@/components/admin/midi/MidiWorkspace'

export default function MidiPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params)
  return <MidiWorkspace projectId={projectId} />
}
