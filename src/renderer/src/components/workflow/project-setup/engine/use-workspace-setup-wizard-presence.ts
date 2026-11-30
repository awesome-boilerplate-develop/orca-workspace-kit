import { useEffect } from 'react'
import { useAppStore } from '@/store'

/** While the guided wizard is on screen the tab reads "Setting up"; leaving it pauses setup ("Setup"). */
export function useWorkspaceSetupWizardPresence(workspaceKey: string): void {
  useEffect(() => {
    useAppStore.getState().setWorkspaceSetupWizardActive(workspaceKey, true)
    return () => useAppStore.getState().setWorkspaceSetupWizardActive(workspaceKey, false)
  }, [workspaceKey])
}
