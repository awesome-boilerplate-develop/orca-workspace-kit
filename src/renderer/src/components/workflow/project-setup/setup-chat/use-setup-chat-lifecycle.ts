// What the setup chat does on its own while the Start and Rules steps are on screen (3.2, 3.5, 3.11; Step 6D).
import { useEffect, useRef } from 'react'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import {
  changeWorkspaceSetupChatAgent,
  startWorkspaceSetupChat,
  workspaceSetupChatAvailability
} from '../setup-session/workspace-setup-chat'
import {
  queuedRulesBatchKey,
  queuedRulesSend,
  sendQueuedSetupChatRules
} from '../setup-session/workspace-setup-chat-queued-rules'
import { ownedAgentSessionDefaultSurface } from '@/lib/agent-session/owned/owned-agent-session'
import {
  useWorkspaceSetupChat,
  type WorkspaceSetupChatView
} from '../setup-session/workspace-setup-chat-view'
import { useWorkspaceSetupSessionTabId } from '../setup-session/workspace-setup-session'
import { useWorkspaceSetupDraftWatch } from '../setup-session/use-workspace-setup-draft-watch'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'

export function isSetupChatStep(stepId: WorkspaceSetupStepId): stepId is 'start' | 'rules' {
  return stepId === 'start' || stepId === 'rules'
}

/**
 * Queued rules go out on their own only into a native chat (Claude Code, Codex structured), between turns or as the
 * start of one, and only for a batch with no send record (a claimed or unconfirmed one waits for Send queued rules).
 * A terminal agent, or an agent configured to run in one, always waits for the member.
 */
function queuedRulesAutoSend(
  session: WorkspaceSetupSession,
  view: WorkspaceSetupChatView,
  root: WorkspaceSetupRoot
): boolean {
  if (!queuedRulesBatchKey(session) || queuedRulesSend(session)) {
    return false
  }
  const chat = session.chat
  if (chat !== null && view.phase !== 'gone' && view.phase !== 'failed') {
    const between = view.phase === 'idle' || view.phase === 'needs-input'
    return chat.surface === 'chat' && between
  }
  const chosen = session.draft.agent.agentId
  return (
    chosen !== null &&
    isTuiAgent(chosen) &&
    view.refusal === null &&
    ownedAgentSessionDefaultSurface(chosen, root.rootWorktreeId) === 'chat'
  )
}

/**
 * Mounted by the wizard while it is shown. Start's first visit starts the chat with the chosen agent (never before
 * the member reaches Start). An agent changed on Choose AI relaunches the running chat. On Rules, queued rules go to a
 * native chat once per batch (see queuedRulesAutoSend). Plans never merge here: only the member's Review does.
 */
function useSetupChatLifecycle({
  workspaceKey,
  root,
  session,
  stepId,
  shown,
  view
}: {
  workspaceKey: string
  root: WorkspaceSetupRoot
  session: WorkspaceSetupSession
  stepId: WorkspaceSetupStepId
  shown: boolean
  view: WorkspaceSetupChatView
}): void {
  const active = shown && session.apply === null && isSetupChatStep(stepId)
  const started = useRef<string | null>(null)
  const changed = useRef<string | null>(null)
  const { setupId, chat } = session

  useEffect(() => {
    if (!active || stepId !== 'start' || chat !== null || started.current === setupId) {
      return
    }
    if (workspaceSetupChatAvailability(workspaceKey) !== null) {
      return
    }
    started.current = setupId
    void startWorkspaceSetupChat(workspaceKey)
  }, [active, chat, setupId, stepId, workspaceKey])

  const chosen = session.draft.agent.agentId
  const relaunch =
    chat !== null && chosen !== null && isTuiAgent(chosen) && chat.agent !== chosen
      ? `${chat.launchId}:${chosen}`
      : null
  useEffect(() => {
    if (!active || relaunch === null || changed.current === relaunch || !chosen) {
      return
    }
    if (!isTuiAgent(chosen)) {
      return
    }
    changed.current = relaunch
    void changeWorkspaceSetupChatAgent(workspaceKey, chosen)
  }, [active, chosen, relaunch, workspaceKey])

  // The claim is written to the session before the send, so this runs once per batch across mounts and restarts.
  const autoSend = queuedRulesAutoSend(session, view, root)
  useEffect(() => {
    if (!active || stepId !== 'rules' || !autoSend || relaunch !== null) {
      return
    }
    if (workspaceSetupChatAvailability(workspaceKey) === null) {
      void sendQueuedSetupChatRules(workspaceKey, { explicit: false })
    }
  }, [active, autoSend, relaunch, stepId, workspaceKey])
}

export type WizardSetupChat = {
  view: WorkspaceSetupChatView
  /** The session's hidden tab, drawn by the panel's surface. */
  tabId: string | null
  /** The step that shows the chat (Start, Rules); null on other steps and while applying. */
  step: 'start' | 'rules' | null
}

/** The wizard's setup chat: draft watch, view and pane, and what it does on its own (useSetupChatLifecycle). */
export function useWizardSetupChat(
  workspaceKey: string,
  root: WorkspaceSetupRoot,
  session: WorkspaceSetupSession,
  stepId: WorkspaceSetupStepId,
  shown: boolean
): WizardSetupChat {
  // The drafts stay current while Project Setup is open (Step 6C), on every step.
  useWorkspaceSetupDraftWatch(workspaceKey, session)
  const view = useWorkspaceSetupChat(workspaceKey, root, session)
  const tabId = useWorkspaceSetupSessionTabId(workspaceKey, root.executionHostId)
  useSetupChatLifecycle({ workspaceKey, root, session, stepId, shown, view })
  return { view, tabId, step: session.apply === null && isSetupChatStep(stepId) ? stepId : null }
}
