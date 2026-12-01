// The end of a setup chat (Cancel, after Apply): attribute a turn the agent just finished, stop it with proof, then
// read the drafts once more for the screen. That last read is taken with the agent stopped, so it claims nothing.
import { useAppStore } from '@/store'
import type { OwnedAgentSessionStop } from '@/lib/agent-session/owned/owned-agent-session'
import {
  selectWorkspaceSetupSession,
  type WorkspaceSetupRoot
} from '../engine/workspace-setup-root'
import {
  flushWorkspaceSetupTurnRead,
  forgetWorkspaceSetupDraftReads,
  readWorkspaceSetupDraftsWithin
} from './workspace-setup-draft-reader'
import { disposeWorkspaceSetupChat } from './workspace-setup-session'

const FINAL_READ_TIMEOUT_MS = 10_000

/**
 * Always disposes (a session launched before its record was saved is stopped too). Cleanup may follow only when
 * this returns ok; an unconfirmed stop leaves the session and its claims for a retry.
 */
export async function stopWorkspaceSetupChatForCleanup(
  workspaceKey: string,
  root: Pick<WorkspaceSetupRoot, 'executionHostId'> | null
): Promise<OwnedAgentSessionStop> {
  // A turn the agent finished just before the stop still counts as its output.
  await flushWorkspaceSetupTurnRead(workspaceKey)
  const stopped = await disposeWorkspaceSetupChat(workspaceKey, root?.executionHostId)
  if (!stopped.ok) {
    return stopped
  }
  if (selectWorkspaceSetupSession(workspaceKey)?.chat) {
    await readWorkspaceSetupDraftsWithin(workspaceKey, FINAL_READ_TIMEOUT_MS)
  }
  forgetWorkspaceSetupDraftReads(workspaceKey)
  useAppStore.getState().setWorkspaceSetupChatLive(workspaceKey, () => null)
  return stopped
}
