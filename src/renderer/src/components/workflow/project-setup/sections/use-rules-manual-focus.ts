import { useEffect, useRef, useState, type RefObject } from 'react'

const EDITOR_FIELD = '[data-setup-rules-manual] textarea, [data-setup-rules-manual-add-text]'

/**
 * Edit manually swaps the pane's list for the editor. Opening shows the editor from the top and lands on its first
 * field; closing restores the list's scroll position and returns to the toggle. Both run after the swap rendered, and
 * only the pane's own scroller moves (never the page around it).
 */
export function useRulesManualFocus(paneRef: RefObject<HTMLElement | null>): {
  scrollRef: RefObject<HTMLDivElement | null>
  toggleRef: RefObject<HTMLButtonElement | null>
  /** Call with the editor's state before the toggle flips. */
  beforeToggle: (wasOpen: boolean) => void
} {
  const scrollRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const listScroll = useRef(0)
  // A fresh object per toggle, so the effect runs once for each.
  const [request, setRequest] = useState<{ target: 'editor' | 'toggle' } | null>(null)
  useEffect(() => {
    if (request === null) {
      return
    }
    const scroller = scrollRef.current
    if (request.target === 'editor') {
      if (scroller) {
        scroller.scrollTop = 0
      }
      const field = paneRef.current?.querySelector<HTMLElement>(EDITOR_FIELD)
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'nearest' })
    } else {
      if (scroller) {
        scroller.scrollTop = listScroll.current
      }
      toggleRef.current?.focus({ preventScroll: true })
    }
  }, [paneRef, request])
  return {
    scrollRef,
    toggleRef,
    beforeToggle: (wasOpen) => {
      if (!wasOpen) {
        listScroll.current = scrollRef.current?.scrollTop ?? 0
      }
      setRequest({ target: wasOpen ? 'toggle' : 'editor' })
    }
  }
}
