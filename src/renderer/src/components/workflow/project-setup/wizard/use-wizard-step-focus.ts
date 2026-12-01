import { useEffect, type RefObject } from 'react'
import { focusOwnedTabSurface } from '@/lib/workspace/tabs/owned/owned-tab-surface-attachments'

/**
 * 3.10 default focus, on each step and run state shown: Start's setup chat composer once its pane is there (the pane
 * takes the keyboard through its owned surface), otherwise the step's primary button.
 */
export function useWizardStepFocus({
  shown,
  focusKey,
  primaryRef,
  hasPrimary,
  composerTabId
}: {
  shown: boolean
  /** Changes when the step or the run state changes. */
  focusKey: string
  primaryRef: RefObject<HTMLButtonElement | null>
  hasPrimary: boolean
  composerTabId: string | null
}): void {
  useEffect(() => {
    if (!shown) {
      return
    }
    if (composerTabId) {
      focusOwnedTabSurface(composerTabId)
    } else if (hasPrimary) {
      primaryRef.current?.focus({ preventScroll: true })
    }
  }, [focusKey, hasPrimary, shown, composerTabId, primaryRef])
}
