import { describe, it, expect } from 'vitest'
import { videosEntityDef } from '@/lib/entities/videos'

describe('videosEntityDef', () => {
  it('uploads the video file instead of taking a pasted URL', () => {
    const url = videosEntityDef.fields.find((f) => f.name === 'url')
    expect(url).toMatchObject({
      widget: 'media', mediaKind: 'video', required: true, autoNameField: 'name',
    })
  })
})
