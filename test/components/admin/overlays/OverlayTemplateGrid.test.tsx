import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OverlayTemplateGrid } from '@/components/admin/overlays/OverlayTemplateGrid'
import type { CatalogEntry } from '@/lib/overlays/types'

const entries = [
  {
    model: 'general-text', category: 'general', template: 'Text', widgetName: 'Text',
    color: 1, isFullscreen: false, size: { width: 1920, height: 1080 }, zodModel: {} as never, fields: [], actions: [],
  },
  {
    model: 'general-hud', category: 'general', template: 'Hud', widgetName: 'Hud',
    color: 2, isFullscreen: false, size: { width: 1920, height: 1080 }, zodModel: {} as never, fields: [], actions: [],
  },
] as CatalogEntry[]

describe('OverlayTemplateGrid', () => {
  it('renders each entry and reports the picked model', () => {
    const onPick = vi.fn()
    render(<OverlayTemplateGrid entries={entries}
      onPick={onPick} />)
    expect(screen.getByText('Hud')).toBeInTheDocument()
    screen.getByText('Text').click()
    expect(onPick).toHaveBeenCalledWith('general-text')
  })

  it('uses the wide placeholder for a template without a preview', () => {
    const { container } = render(<OverlayTemplateGrid entries={entries}
      onPick={vi.fn()} />)
    const srcs = Array.from(container.querySelectorAll('img')).map((i) => i.getAttribute('src'))
    expect(srcs).toContain('/placeholders/image-wide.png')
  })
})
