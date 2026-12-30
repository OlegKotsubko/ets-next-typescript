'use client'
import { useEffect } from 'react'

const QUESTION = 'The CSS has unsaved changes. Leave without saving?'

/**
 * Asks before the page is left with unsaved text: closing or reloading the tab,
 * and following any link in the app. Next has no event that covers every link,
 * so the click is caught before the link sees it. The browser's Back button
 * inside the app is not covered.
 */
export function useUnsavedGuard(active: boolean) {
  useEffect(() => {
    if (!active) return undefined
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault() }
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href]')
      if (!link || link.getAttribute('target') === '_blank') return
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return // opens elsewhere
      if (window.confirm(QUESTION)) return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('beforeunload', onUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [active])
}
