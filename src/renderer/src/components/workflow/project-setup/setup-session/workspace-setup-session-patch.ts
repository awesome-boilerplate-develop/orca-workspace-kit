// Small persisted changes to a workspace's setup session from the chat (queue claim, answers), compare-and-set.
import { useAppStore } from '@/store'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { selectWorkspaceSetupSession } from '../engine/workspace-setup-root'

export type PendingChatTextField =
  | 'pendingDescription'
  | 'pendingRulesMessage'
  | 'pendingSkillsMessage'

/** Chat composer text as the member types it (3.2 Describe, 3.5 Rules): kept until a launched agent has it. */
export function editPendingChatText(
  workspaceKey: string,
  field: PendingChatTextField,
  text: string
): void {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (session) {
    patchWorkspaceSetupSession(workspaceKey, session.setupId, (current) =>
      (current[field] ?? '') === text ? null : { [field]: text || null }
    )
  }
}

/** A launch took the typed text: Describe's always, the Rules message when the launch carried the rules. */
export function clearPendingChatText(
  workspaceKey: string,
  setupId: string,
  started: { rules: boolean; skills: boolean }
): void {
  patchWorkspaceSetupSession(workspaceKey, setupId, (session) =>
    session.pendingDescription ||
    (started.rules && session.pendingRulesMessage) ||
    (started.skills && session.pendingSkillsMessage)
      ? {
          pendingDescription: null,
          ...(started.rules ? { pendingRulesMessage: null } : {}),
          ...(started.skills ? { pendingSkillsMessage: null } : {})
        }
      : null
  )
}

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
