// Small persisted changes to a workspace's setup session from the chat (queue claim, answers), compare-and-set.
import { useAppStore } from '@/store'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { selectWorkspaceSetupSession } from '../engine/workspace-setup-root'

/**
 * Applies `update` to the current session of `setupId` only (a cancelled or replaced setup is left alone). `update`
 * returns null to change nothing. Returns whether the change landed.
 */
export function patchWorkspaceSetupSession(
  workspaceKey: string,
  setupId: string,
  update: (session: WorkspaceSetupSession) => Partial<WorkspaceSetupSession> | null
): boolean {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = selectWorkspaceSetupSession(workspaceKey)
    if (!current || current.setupId !== setupId) {
      return false
    }
    const patch = update(current)
    if (!patch) {
      return false
    }
    if (
      useAppStore
        .getState()
        .transitionWorkspaceSetupSession(workspaceKey, current, { ...current, ...patch })
    ) {
      return true
    }
  }
  return false
}
