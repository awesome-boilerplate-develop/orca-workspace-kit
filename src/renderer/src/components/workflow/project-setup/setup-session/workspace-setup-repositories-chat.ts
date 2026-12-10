import { sendWorkspaceSetupChat, startWorkspaceSetupChat } from './workspace-setup-chat'
import { editPendingChatText } from './workspace-setup-session-patch'
import { selectWorkspaceSetupSession } from '../engine/workspace-setup-root'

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
