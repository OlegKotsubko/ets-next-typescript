import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RundownCard } from '@/components/admin/rundowns/RundownCard'
import type { Rundown } from '@/lib/entities/rundowns'

vi.mock('@/store/apis/rundownOverlaysApi', () => ({
  useListRundownOverlaysQuery: () => ({
    data: [
      { category: 'GGL', model: 'ggl-mvp' },
      { category: 'ggl', model: 'ggl-player' },
      { category: 'general', model: 'general-text' },
    ],
  }),
}))

vi.mock('@/lib/overlays/packs.generated', () => ({
  packs: [{ name: 'general', title: 'General', logoUrl: '/overlays/general/logo.png', logoKind: 'image' }],
}))

const rundown: Rundown = {
  id: 4, uuid: 'u', projectId: 3, userId: null, name: 'New Rundown 1', image: null,
  createdAt: '', updatedAt: '',
}

describe('RundownCard', () => {
  it('opens the editor, and lists each overlay pack once', () => {
    render(<RundownCard rundown={rundown}
      projectId="3" />)
    expect(screen.getByRole('link', { name: 'New Rundown 1' }))
      .toHaveAttribute('href', '/projects/3/rundowns/4')
    expect(screen.getAllByText('GGL')).toHaveLength(1)
    expect(screen.getByText('GENERAL')).toBeInTheDocument()
  })

  it("marks a pack with its logo from public/overlays, the generic icon when it has none", () => {
    render(<RundownCard rundown={rundown}
      projectId="3" />)
    expect(screen.getByRole('img', { name: 'General' })).toHaveAttribute('src', '/overlays/general/logo.png')
    expect(screen.getAllByTestId('ViewQuiltSharpIcon')).toHaveLength(1)
  })
})
