import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { TitleBackground } from '@/components/broadcast/TitleBackground'

describe('TitleBackground', () => {
  it('renders nothing without a background', () => {
    expect(render(<TitleBackground />).container.innerHTML).toBe('')
    expect(render(<TitleBackground background={{ video: null, image: null }} />).container.innerHTML).toBe('')
  })
  it('renders the image', () => {
    const { container } = render(<TitleBackground background={{ video: null, image: '/m/bg.png' }} />)
    expect(container.querySelector('img')).toHaveAttribute('src', '/m/bg.png')
    expect(container.querySelector('video')).toBeNull()
  })
  it('renders the video looping and muted', () => {
    const { container } = render(<TitleBackground background={{ video: '/m/bed.webm', image: null }} />)
    const v = container.querySelector('video') as HTMLVideoElement
    expect(v).toHaveAttribute('src', '/m/bed.webm')
    expect(v).toHaveAttribute('loop')
    expect(v.muted).toBe(true)
  })
  it('renders both with the video above the image', () => {
    const { container } = render(<TitleBackground background={{ video: '/m/bed.webm', image: '/m/bg.png' }} />)
    const tags = Array.from(container.querySelectorAll('img, video')).map((e) => e.tagName)
    expect(tags).toEqual(['IMG', 'VIDEO'])
  })
})
