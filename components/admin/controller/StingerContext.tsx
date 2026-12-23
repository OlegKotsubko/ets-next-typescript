'use client'
import {
  createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode,
} from 'react'

// The controller's global stinger (etalon user settings `mixer`): when on, a
// fullscreen take plays this video over the whole canvas. It is the operator's
// choice for this rundown, kept in this browser — sent with each take, never
// stored server-side.
export type StingerSetting = { enabled: boolean; url: string | null }

const OFF: StingerSetting = { enabled: false, url: null }
const CHANGE_EVENT = 'ets:controller-stinger'
const keyOf = (rundownId: string) => `ets.controller.stinger.${rundownId}`

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function parse(raw: string | null): StingerSetting {
  if (!raw) return OFF
  try {
    const v = JSON.parse(raw) as Partial<StingerSetting>
    return { enabled: v.enabled === true, url: typeof v.url === 'string' && v.url ? v.url : null }
  } catch {
    return OFF
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

type Value = {
  setting: StingerSetting
  update: (patch: Partial<StingerSetting>) => void
  /** The URL to send with a take, or undefined when the stinger is off/unset. */
  activeStinger: string | undefined
}

const StingerContext = createContext<Value>({ setting: OFF, update: () => {}, activeStinger: undefined })

export function StingerProvider({ rundownId, children }: { rundownId: string; children: ReactNode }) {
  const key = keyOf(rundownId)
  // The raw string is the snapshot (stable between reads); the server render
  // and the first client render both see "off", so hydration matches.
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null)
  const setting = useMemo(() => parse(raw), [raw])

  const update = useCallback((patch: Partial<StingerSetting>) => {
    const next = { ...parse(read(key)), ...patch }
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // Storage unavailable (private window): the choice just isn't kept.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }, [key])

  const value = useMemo<Value>(() => ({
    setting,
    update,
    activeStinger: setting.enabled && setting.url ? setting.url : undefined,
  }), [setting, update])

  return <StingerContext.Provider value={value}>
    {children}
  </StingerContext.Provider>
}

export function useControllerStinger(): Value {
  return useContext(StingerContext)
}
