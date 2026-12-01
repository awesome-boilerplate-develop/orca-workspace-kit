import { useEffect } from 'react'
import { useAppStore } from '@/store'

/**
 * While the guided wizard is on screen the tab reads "Setting up"; leaving it pauses setup ("Setup"). A wizard kept
 * mounted but hidden (another workspace tab, a retained view) is not on screen.
 */
export function useWorkspaceSetupWizardPresence(workspaceKey: string, onScreen = true): void {
  useEffect(() => {
    if (!onScreen) {
      return
    }
    useAppStore.getState().setWorkspaceSetupWizardActive(workspaceKey, true)
    return () => useAppStore.getState().setWorkspaceSetupWizardActive(workspaceKey, false)
  }, [onScreen, workspaceKey])
}
