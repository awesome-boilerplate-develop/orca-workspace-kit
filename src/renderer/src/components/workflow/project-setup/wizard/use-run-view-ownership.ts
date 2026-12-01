import { useEffect, useId } from 'react'
import {
  releaseWorkspaceSetupRunView,
  setWorkspaceSetupViewOnScreen
} from '../engine/workspace-setup-apply-state'

/**
 * This wizard instance as the owner of the run view it shows (hidden copies in other tabs have their own token).
 * Leaving (hidden or unmounted) releases whatever run it owned, so that run's end goes the background way (toast,
 * Needs attention). Whether the owner is on screen is read when a run is installed, after the async plan rebuild.
 */
export function useRunViewOwnership(workspaceKey: string, shown: boolean): string {
  const owner = useId()
  useEffect(() => {
    setWorkspaceSetupViewOnScreen(owner, shown)
    if (!shown) {
      releaseWorkspaceSetupRunView(workspaceKey, owner)
    }
    return () => {
      setWorkspaceSetupViewOnScreen(owner, false)
      releaseWorkspaceSetupRunView(workspaceKey, owner)
    }
  }, [owner, shown, workspaceKey])
  return owner
}
