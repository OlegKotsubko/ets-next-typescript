import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OverlayThumbnail } from '@/components/admin/overlays/OverlayThumbnail'

describe('OverlayThumbnail', () => {
  it('renders an img when src is present', () => {
    const { container } = render(<OverlayThumbnail src="/x.png"
      label="Text" />)
    expect(container.querySelector('img')).toBeTruthy()
  })

  it('shows the wide placeholder when src is absent or empty', () => {
    render(<OverlayThumbnail src={null}
      label="Text" />)
    expect(screen.getByRole('img', { name: 'Text' })).toHaveAttribute('src', '/placeholders/image-wide.png')
    render(<OverlayThumbnail src=""
      label="Empty" />)
    expect(screen.getByRole('img', { name: 'Empty' })).toHaveAttribute('src', '/placeholders/image-wide.png')
  })
})
