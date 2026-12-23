import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { StingerProvider, useControllerStinger } from '@/components/admin/controller/StingerContext'

const wrap = (rundownId: string) => function W({ children }: { children: ReactNode }) {
  return <StingerProvider rundownId={rundownId}>
    {children}
  </StingerProvider>
}

describe('controller stinger setting', () => {
  beforeEach(() => { localStorage.clear() })

  it('is off by default', () => {
    const { result } = renderHook(() => useControllerStinger(), { wrapper: wrap('4') })
    expect(result.current.setting).toEqual({ enabled: false, url: null })
    expect(result.current.activeStinger).toBeUndefined()
  })

  it('on with a picked mixer becomes the active stinger', () => {
    const { result } = renderHook(() => useControllerStinger(), { wrapper: wrap('4') })
    act(() => { result.current.update({ enabled: true, url: '/m/s.webm' }) })
    expect(result.current.activeStinger).toBe('/m/s.webm')
  })

  it('off keeps the pick but sends nothing', () => {
    const { result } = renderHook(() => useControllerStinger(), { wrapper: wrap('4') })
    act(() => { result.current.update({ enabled: true, url: '/m/s.webm' }) })
    act(() => { result.current.update({ enabled: false }) })
    expect(result.current.setting.url).toBe('/m/s.webm')
    expect(result.current.activeStinger).toBeUndefined()
  })

  it('is remembered per rundown', () => {
    const first = renderHook(() => useControllerStinger(), { wrapper: wrap('4') })
    act(() => { first.result.current.update({ enabled: true, url: '/m/s.webm' }) })
    first.unmount()
    expect(renderHook(() => useControllerStinger(), { wrapper: wrap('4') }).result.current.activeStinger).toBe('/m/s.webm')
    expect(renderHook(() => useControllerStinger(), { wrapper: wrap('5') }).result.current.activeStinger).toBeUndefined()
  })

  it('ignores a corrupt saved value', () => {
    localStorage.setItem('ets.controller.stinger.4', '{not json')
    const { result } = renderHook(() => useControllerStinger(), { wrapper: wrap('4') })
    expect(result.current.setting).toEqual({ enabled: false, url: null })
  })
})
