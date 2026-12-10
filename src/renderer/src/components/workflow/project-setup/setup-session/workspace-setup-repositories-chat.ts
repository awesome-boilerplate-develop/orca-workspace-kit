import { sendWorkspaceSetupChat, startWorkspaceSetupChat } from './workspace-setup-chat'
import { editPendingChatText } from './workspace-setup-session-patch'
import {
  resolveWorkspaceSetupRoot,
  selectWorkspaceSetupSession
} from '../engine/workspace-setup-root'
import { useAppStore } from '@/store'
import { readOwnedAgentSessionStatus } from '@/lib/agent-session/owned/owned-agent-session-messaging'
import { workspaceSetupSessionOwner } from './workspace-setup-session'

/**
 * The Repositories chat continues the Start step's session (3.3): a live one gets the words as a message; a
 * recorded one that is gone is relaunched from its drafts first; with none yet the words start it like Start does.
 */
export async function sendRepositoriesChatMessage(
  workspaceKey: string,
  text: string,
  live: boolean
): Promise<boolean> {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session) {
    return false
  }
  if (!session.chat) {
    editPendingChatText(workspaceKey, 'pendingDescription', text)
    const started = await startWorkspaceSetupChat(workspaceKey)
    return started.ok || started.refusal.reason === 'manual-delivery'
  }
  if (!live) {
    const relaunched = await startWorkspaceSetupChat(workspaceKey)
    if (!relaunched.ok) {
      return relaunched.refusal.reason === 'manual-delivery'
    }
  }
  const result = await sendWorkspaceSetupChat(workspaceKey, { kind: 'member', text })
  return result.ok || result.refusal.reason === 'manual-delivery'
}

/**
 * The chip "Suggest descriptions with AI" (3.3): the chip's label is the member's message and the describe prompt
 * rides with it, folded in the transcript. With no chat yet it starts one with that prompt, never through the Start
 * description. The turn is remembered so the preview shows the describing strip for this turn only.
 */
export async function sendRepositoriesDescribe(
  workspaceKey: string,
  label: string,
  live: boolean
): Promise<boolean> {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session) {
    return false
  }
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  const after = root
    ? readOwnedAgentSessionStatus(
        useAppStore.getState(),
        workspaceSetupSessionOwner(workspaceKey, root.executionHostId)
      ).turnEndedAt
    : null
  const mark = (value: { after: number | null } | null): void =>
    useAppStore
      .getState()
      .setWorkspaceSetupChatLive(workspaceKey, (state) => ({ ...state, repoDescribe: value }))
  mark({ after })
  const sent = await deliverDescribe(workspaceKey, label, live, session.chat !== null)
  if (!sent) {
    mark(null)
  }
  return sent
}

async function deliverDescribe(
  workspaceKey: string,
  label: string,
  live: boolean,
  hasChat: boolean
): Promise<boolean> {
  if (!hasChat) {
    const started = await startWorkspaceSetupChat(workspaceKey, { describe: { label } })
    return started.ok || started.refusal.reason === 'manual-delivery'
  }
  if (!live) {
    const relaunched = await startWorkspaceSetupChat(workspaceKey)
    if (!relaunched.ok) {
      return relaunched.refusal.reason === 'manual-delivery'
    }
  }
  const result = await sendWorkspaceSetupChat(workspaceKey, {
    kind: 'describe-repositories',
    label
  })
  return result.ok || result.refusal.reason === 'manual-delivery'
}
