import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'

const assets = [
  { id: 1, name: 'Logo', url: 'https://cdn.example/1/logo.png', assetType: 'decor', mimeType: 'image/png' },
  { id: 2, name: 'Loop', url: 'https://cdn.example/1/loop.webm', assetType: 'background', mimeType: 'video/webm' },
  { id: 3, name: 'Old', url: 'https://cdn.example/1/old.JPG', assetType: 'background', mimeType: null },
]
const videos = [
  { id: 10, name: 'Whoosh', url: 'https://cdn.example/1/whoosh.webm', videoType: 'mixer' },
  { id: 11, name: 'Bed', url: 'https://cdn.example/1/bed.webm', videoType: 'background' },
]

vi.mock('@/store/apis/assetsApi', () => ({ useListAssetsQuery: () => ({ data: assets }) }))
vi.mock('@/store/apis/videosApi', () => ({ useListVideosQuery: () => ({ data: videos }) }))

import { useProjectLibrary } from '@/components/admin/media/useProjectLibrary'

describe('useProjectLibrary', () => {
  it('lists image assets, using the file extension when the mime type is unknown', () => {
    const { result } = renderHook(() => useProjectLibrary('1', 'image'))
    expect(result.current).toEqual([
      { id: 1, name: 'Logo', url: 'https://cdn.example/1/logo.png' },
      { id: 3, name: 'Old', url: 'https://cdn.example/1/old.JPG' },
    ])
  })
  it('filters image assets by asset type', () => {
    const { result } = renderHook(() => useProjectLibrary('1', 'image', { assetType: 'background' }))
    expect(result.current.map((i) => i.id)).toEqual([3])
  })
  it('lists videos, optionally by video type', () => {
    expect(renderHook(() => useProjectLibrary('1', 'video')).result.current.map((i) => i.id)).toEqual([10, 11])
    expect(renderHook(() => useProjectLibrary('1', 'video', { videoType: 'mixer' })).result.current.map((i) => i.id))
      .toEqual([10])
  })
})
