import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OverlayCard } from '@/components/admin/overlays/OverlayCard'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'

const overlay: RundownOverlay = {
  id: 5, rundownId: 2, projectId: 3, model: 'general-text', category: 'general',
  template: 'Text', widgetName: 'Lower Third', layer: 4, color: 2,
  displayFilter: '1', previewImg: null, isFullscreen: false, hasNextButton: false,
  order: 0,
  inMixer: null, outMixer: null, innerMixer: null, inTransitionCutPoint: null, outTransitionCutPoint: null, backgroundVideo: null, backgroundImage: null, data: { widget: { text: 'hi' } },
}

describe('OverlayCard', () => {
  it('shows name, category, layer, display filter, and a fallback thumbnail', () => {
    const { container } = render(<OverlayCard overlay={overlay}
      selected={false}
      onSelect={vi.fn()} />)
    expect(screen.getByText('Lower Third')).toBeInTheDocument()
    expect(screen.getByText('GENERAL')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull() // previewImg is null
  })

  it('the settings button selects; while selected it is a close button', () => {
    const onSelect = vi.fn()
    const { rerender } = render(<OverlayCard overlay={overlay}
      selected={false}
      onSelect={onSelect} />)
    screen.getByRole('button', { name: 'Edit Lower Third settings' }).click()
    expect(onSelect).toHaveBeenCalledTimes(1)
    rerender(<OverlayCard overlay={overlay}
      selected
      onSelect={onSelect} />)
    expect(screen.getByRole('button', { name: 'Close Lower Third settings' })).toBeInTheDocument()
  })
})
