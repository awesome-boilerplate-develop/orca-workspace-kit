import { useAppStore } from '@/store'
import { readOwnedAgentSessionStatus } from '@/lib/agent-session/owned/owned-agent-session-messaging'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { workspaceSetupSessionOwner } from '../setup-session/workspace-setup-session'

/** The agent is between turns (a terminal agent without status reports never leaves `starting`). */
export function setupChatTurnOver(view: Pick<WorkspaceSetupChatView, 'phase' | 'chat'>): boolean {
  return view.phase !== 'working' && !(view.phase === 'starting' && view.chat?.surface === 'chat')
}

/** The agent is still between the same turns it was when the read started: a merge of that read may land. */
export function stillSettledAt(workspaceKey: string, turnEndedAt: number | null): boolean {
  const status = readOwnedAgentSessionStatus(
    useAppStore.getState(),
    workspaceSetupSessionOwner(workspaceKey)
  )
  return status.phase !== 'working' && status.turnEndedAt === turnEndedAt
}

export const SUPERSEDED_RETRY_MS = 500
