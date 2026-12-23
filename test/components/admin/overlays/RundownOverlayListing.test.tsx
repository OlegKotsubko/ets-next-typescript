import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { RundownOverlayListing, reorderIds } from '@/components/admin/overlays/RundownOverlayListing'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'

function ov(id: number, color: number, name: string): RundownOverlay {
  return {
    id, rundownId: 2, projectId: 3, model: 'general-text', category: 'general',
    template: 'Text', widgetName: name, layer: 1, color, displayFilter: null,
    previewImg: null, isFullscreen: false, hasNextButton: false, order: id,
  inMixer: null, outMixer: null, innerMixer: null, inTransitionCutPoint: null, outTransitionCutPoint: null, backgroundVideo: null, backgroundImage: null, data: { widget: {} },
  }
}
const overlays = [ov(1, 2, 'Alpha'), ov(2, 5, 'Beta'), ov(3, 2, 'Gamma')]

function props(over = {}) {
  return {
    overlays, activeColors: new Set<number>(), selectedId: null,
    onToggleColor: vi.fn(), onResetColors: vi.fn(), onSelect: vi.fn(), onReorder: vi.fn(), ...over,
  }
}

function drag(fromId: number, toId: number) {
  const dataTransfer = { effectAllowed: '', setData: vi.fn() }
  fireEvent.dragStart(screen.getByTestId(`overlay-row-${fromId}`), { dataTransfer })
  fireEvent.dragOver(screen.getByTestId(`overlay-row-${toId}`), { dataTransfer })
  fireEvent.drop(screen.getByTestId(`overlay-row-${toId}`), { dataTransfer })
}

describe('reorderIds', () => {
  it('moves an id down into the target slot', () => {
    expect(reorderIds([1, 2, 3], 1, 3)).toEqual([2, 3, 1])
  })
  it('moves an id up into the target slot', () => {
    expect(reorderIds([1, 2, 3], 3, 1)).toEqual([3, 1, 2])
  })
  it('is a no-op onto itself', () => {
    const ids = [1, 2, 3]
    expect(reorderIds(ids, 2, 2)).toBe(ids)
  })
})

describe('RundownOverlayListing', () => {
  it('shows all overlays when no color is active', () => {
    render(<RundownOverlayListing {...props()} />)
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(screen.getByText('Gamma')).toBeInTheDocument()
  })

  it('narrows to the active color', () => {
    render(<RundownOverlayListing {...props({ activeColors: new Set([2]) })} />)
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.queryByText('Beta')).toBeNull()
    expect(screen.getByText('Gamma')).toBeInTheDocument()
  })

  it('offers only the colors in use, plus a reset while filtering', () => {
    const p = props({ activeColors: new Set([2]) })
    render(<RundownOverlayListing {...p} />)
    expect(screen.getAllByRole('button', { name: /^color \d$/i })).toHaveLength(2)
    screen.getByRole('button', { name: 'Reset filter' }).click()
    expect(p.onResetColors).toHaveBeenCalled()
  })

  it('the settings button selects an overlay, and deselects the selected one', () => {
    const p = props({ selectedId: 2 })
    render(<RundownOverlayListing {...p} />)
    screen.getByRole('button', { name: 'Edit Alpha settings' }).click()
    expect(p.onSelect).toHaveBeenLastCalledWith(1)
    screen.getByRole('button', { name: 'Close Beta settings' }).click()
    expect(p.onSelect).toHaveBeenLastCalledWith(null)
  })

  it('dragging the first overlay onto the last reorders', () => {
    const p = props()
    render(<RundownOverlayListing {...p} />)
    drag(1, 3)
    expect(p.onReorder).toHaveBeenCalledWith([2, 3, 1])
  })

  it('does not reorder while a color filter is active', () => {
    render(<RundownOverlayListing {...props({ activeColors: new Set([2]) })} />)
    expect(screen.getByTestId('overlay-row-1')).toHaveAttribute('draggable', 'false')
  })
})
