import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrandLogo } from '@/components/admin/layout/BrandLogo'

describe('BrandLogo', () => {
  it('shows the D\\TS logo image at the requested height', () => {
    render(<BrandLogo height={30} />)
    const img = screen.getByRole('img', { name: 'D\\TS' })
    expect(img).toHaveAttribute('src', '/brand/logo.svg')
    expect(img).toHaveAttribute('height', '30')
  })
})
