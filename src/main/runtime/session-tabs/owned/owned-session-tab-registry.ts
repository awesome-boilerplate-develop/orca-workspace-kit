// Owned tabs (Project Setup's agent) this host must never show, select or close for a paired
// device. The window declares them right after it hides the tab, in the same task as the create,
// so main knows before it publishes; the saved session keeps them across restarts.

import type { WorkspaceSessionState } from '../../../../shared/workspace-session/workspace-session-state-types'
import {
  ownedSessionTabKeys,
  type OwnedSessionTabKeys
} from '../../../../shared/remote-runtime/session-graph/owned-session-tab-projection'

const declaredSessionIds = new Set<string>()
const declaredTerminalTabIds = new Set<string>()

export function declareOwnedSessionTabs(keys: {
  sessionIds: readonly string[]
  terminalTabIds: readonly string[]
}): void {
  for (const id of keys.sessionIds) {
    declaredSessionIds.add(id)
  }
  for (const id of keys.terminalTabIds) {
    declaredTerminalTabIds.add(id)
  }
}

/** Declared ids (this run) plus the saved session's owned rows for the worktree. */
export function ownedSessionTabKeysFor(
  session: WorkspaceSessionState | null | undefined,
  worktreeId: string
): OwnedSessionTabKeys | null {
  const saved = ownedSessionTabKeys(session?.unifiedTabs?.[worktreeId])
  if (!saved && declaredSessionIds.size === 0 && declaredTerminalTabIds.size === 0) {
    return null
  }
  return {
    sessionIds: new Set([...declaredSessionIds, ...(saved?.sessionIds ?? [])]),
    terminalTabIds: new Set([...declaredTerminalTabIds, ...(saved?.terminalTabIds ?? [])])
  }
}

/** Whether a session (chat) is owned, for per-session admission (status, close) of paired devices. */
export function isOwnedSession(
  session: WorkspaceSessionState | null | undefined,
  worktreeId: string | null | undefined,
  sessionId: string
): boolean {
  if (declaredSessionIds.has(sessionId)) {
    return true
  }
  const tabs = worktreeId ? session?.unifiedTabs?.[worktreeId] : undefined
  return Boolean(
    tabs?.some(
      (tab) => tab.ownedBy && tab.contentType === 'agent-session' && tab.entityId === sessionId
    )
  )
}

/** A paired device never sees or acts on an owned session; this machine's window and CLI do. */
export function ownedSessionHiddenFrom(
  caller: {
    pairedDeviceId?: string
    runtime: {
      getWorkspaceSessionForWorktree?: (
        worktreeId: string
      ) => WorkspaceSessionState | null | undefined
    }
  },
  sessionId: string,
  workspaceId: string | null | undefined
): boolean {
  if (caller.pairedDeviceId === undefined) {
    return false
  }
  const session = workspaceId ? caller.runtime.getWorkspaceSessionForWorktree?.(workspaceId) : null
  return isOwnedSession(session, workspaceId, sessionId)
}

/** Whether a terminal (by tab id) is owned, for a paired device's terminal list and close. */
export function ownedTerminalHiddenFrom(
  caller: Parameters<typeof ownedSessionHiddenFrom>[0],
  terminal: { tabId: string; worktreeId: string }
): boolean {
  if (caller.pairedDeviceId === undefined) {
    return false
  }
  const keys = ownedSessionTabKeysFor(
    caller.runtime.getWorkspaceSessionForWorktree?.(terminal.worktreeId),
    terminal.worktreeId
  )
  return keys?.terminalTabIds.has(terminal.tabId) === true
}
