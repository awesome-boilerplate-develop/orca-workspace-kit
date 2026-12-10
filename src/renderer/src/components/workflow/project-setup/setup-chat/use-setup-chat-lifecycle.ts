// What the setup chat does on its own while the Start and Rules steps are on screen (3.2, 3.5, 3.11; Step 6D).
import { useEffect, useRef, useState } from 'react'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import {
  changeWorkspaceSetupChatAgent,
  workspaceSetupChatAvailability
} from '../setup-session/workspace-setup-chat'
import {
  queuedRulesBatchKey,
  queuedRulesSend,
  sendQueuedSetupChatRules
} from '../setup-session/workspace-setup-chat-queued-rules'
import { ownedAgentSessionDefaultSurface } from '@/lib/agent-session/owned/owned-agent-session-chat-support'
import {
  useWorkspaceSetupChat,
  type WorkspaceSetupChatView
} from '../setup-session/workspace-setup-chat-view'
import { useWorkspaceSetupSessionTabId } from '../setup-session/workspace-setup-session'
import { useWorkspaceSetupDraftWatch } from '../setup-session/use-workspace-setup-draft-watch'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import { onRulesEditorSettled, rulesEditorBusy } from '../sections/rules-pane-editing'
import {
  settleOwnSetupChatTurn,
  reviewWorkspaceRulePlan,
  ruleSuggestionsRequested
} from '../setup-session/workspace-setup-chat-review'
import { useRepositoriesPlanAutoMerge } from './use-repositories-plan-auto-merge'
import { setupChatTurnOver, stillSettledAt, SUPERSEDED_RETRY_MS } from './setup-chat-turn'

export { setupChatTurnOver }
import { autoDescribeRepositories } from '../setup-session/workspace-setup-repositories-auto-describe'
import {
  repositoryPreviewLines,
  undescribedRepositoryCount
} from '../sections/repositories-preview-lines'
import { repositoriesChatLive } from './RepositoriesChatTools'
import { reviewWorkspaceSkillPlan } from '../setup-session/workspace-setup-chat-skill-review'
import { scannedRepos } from '../wizard/StartStep'

export function isSetupChatStep(
  stepId: WorkspaceSetupStepId
): stepId is 'start' | 'repositories' | 'rules' | 'skills' {
  return (
    stepId === 'start' || stepId === 'repositories' || stepId === 'rules' || stepId === 'skills'
  )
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
  return (
    queuedRulesBatchKey(session) !== null &&
    !queuedRulesSend(session) &&
    nativeChatTakesMessage(session, view, root)
  )
}

/**
 * Repositories (3.3): the agent describes the repositories on arrival, once per workspace. Not when descriptions
 * already came from the Start chat (some repo has one while a chat exists), or the claim is already written.
 */
function repositoriesAutoDescribe(
  session: WorkspaceSetupSession,
  view: WorkspaceSetupChatView,
  root: WorkspaceSetupRoot
): boolean {
  if (session.repositoriesDescribeClaimed) {
    return false
  }
  const lines = repositoryPreviewLines(session.draft)
  const missing = undescribedRepositoryCount(lines)
  const describedByChat = session.chat !== null && missing < lines.length
  return missing > 0 && !describedByChat && nativeChatTakesMessage(session, view, root)
}

/** A native chat (never a terminal agent) between turns, or one a send would start. */
function nativeChatTakesMessage(
  session: WorkspaceSetupSession,
  view: WorkspaceSetupChatView,
  root: WorkspaceSetupRoot
): boolean {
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
 * Mounted by the wizard while it is shown. The chat starts only on the member's Describe with … on Start (3.2) or an
 * action on Rules; nothing here starts it. An agent changed on Choose AI relaunches the running chat. On Rules, queued rules go to a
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
  const changed = useRef<string | null>(null)
  const { chat } = session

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
  const describeDue = repositoriesAutoDescribe(session, view, root)
  useEffect(() => {
    if (!active || stepId !== 'rules' || !autoSend || relaunch !== null) {
      return
    }
    if (workspaceSetupChatAvailability(workspaceKey) === null) {
      void sendQueuedSetupChatRules(workspaceKey, { explicit: false })
    }
  }, [active, autoSend, relaunch, stepId, workspaceKey])

  useEffect(() => {
    if (!active || stepId !== 'repositories' || !describeDue || relaunch !== null) {
      return
    }
    if (workspaceSetupChatAvailability(workspaceKey) === null) {
      void autoDescribeRepositories(workspaceKey, repositoriesChatLive(view))
    }
  }, [active, describeDue, relaunch, stepId, view, workspaceKey])
}

/**
 * 3.5: the Rules table takes the latest valid rule plan once the agent's turn ends (6A merge, the member's edits
 * win). A field being edited in the Rules pane (focused, or with unsaved text) holds it until it is left or saved. A revision counts as
 * merged only after a read and merge that landed; one superseded (rewritten, or the agent's turn moved during the
 * read) is retried on the latest settled read. A turn the member started (typed or a chip) writes its new suggestions;
 * one Aurox's own prompt started (`ownTurn`) leaves them waiting in the pane. Nothing merges once Apply has started.
 */
function useRulePlanAutoMerge(
  workspaceKey: string,
  view: WorkspaceSetupChatView,
  applying: boolean
): void {
  const read = view.drafts['rule-plan']
  const launchId = view.chat?.launchId ?? null
  const settled = view.chat !== null && setupChatTurnOver(view)
  const turnEndedAt = view.turnEndedAt
  const signature = view.rulePlanReady ? (read?.signature ?? null) : null
  const ownTurn = view.chat?.ownTurn ?? null
  // The read of the plan file was taken after this turn ended: only then does it say what the turn brought.
  const readThisTurn = read?.agentTurnId === turnEndedAt
  const merged = useRef<string | null>(null)
  const [retries, setRetries] = useState(0)
  useEffect(() => {
    if (applying || !settled || !launchId) {
      return undefined
    }
    if (!signature) {
      // Nothing to merge: Aurox's own turn has ended without a new plan.
      if (readThisTurn) {
        settleOwnSetupChatTurn(workspaceKey, turnEndedAt)
      }
      return undefined
    }
    const target = `${launchId}:${signature}`
    if (merged.current === target) {
      return undefined
    }
    if (rulesEditorBusy()) {
      // The member is typing in the Rules pane: merge once the field is left or its text saved.
      return onRulesEditorSettled(() => setRetries((count) => count + 1))
    }
    let live = true
    let timer: ReturnType<typeof setTimeout> | null = null
    void reviewWorkspaceRulePlan(workspaceKey, {
      acceptSuggestions: ruleSuggestionsRequested(workspaceKey),
      settled: () => stillSettledAt(workspaceKey, turnEndedAt)
    }).then((result) => {
      if (result.ok) {
        merged.current = target
      }
      if (
        readThisTurn &&
        (result.ok || result.reason === 'no-plan' || result.reason === 'invalid')
      ) {
        settleOwnSetupChatTurn(workspaceKey, turnEndedAt)
      }
      if (!result.ok && result.reason === 'superseded' && live) {
        timer = setTimeout(() => setRetries((count) => count + 1), SUPERSEDED_RETRY_MS)
      }
    })
    return () => {
      live = false
      if (timer) {
        clearTimeout(timer)
      }
    }
  }, [
    applying,
    launchId,
    ownTurn,
    readThisTurn,
    retries,
    settled,
    signature,
    turnEndedAt,
    workspaceKey
  ])
}

/**
 * 3.6b: the Skills list takes the latest valid skill plan once the agent's turn ends (the member's own choices
 * stay). Same retry rule as the rule plan: a read the agent's turn moved under is retried on the latest.
 */
function useSkillPlanAutoMerge(
  workspaceKey: string,
  view: WorkspaceSetupChatView,
  applying: boolean
): void {
  const read = view.drafts['skill-plan']
  const launchId = view.chat?.launchId ?? null
  const settled = view.chat !== null && setupChatTurnOver(view)
  const turnEndedAt = view.turnEndedAt
  const signature = view.skillPlanReady ? (read?.signature ?? null) : null
  const merged = useRef<string | null>(null)
  const [retries, setRetries] = useState(0)
  useEffect(() => {
    if (applying || !settled || !launchId || !signature) {
      return undefined
    }
    const target = `${launchId}:${signature}`
    if (merged.current === target) {
      return undefined
    }
    let live = true
    let timer: ReturnType<typeof setTimeout> | null = null
    void reviewWorkspaceSkillPlan(workspaceKey, {
      settled: () => stillSettledAt(workspaceKey, turnEndedAt)
    }).then((result) => {
      if (result.ok) {
        merged.current = target
      }
      if (!result.ok && (result.reason === 'superseded' || result.reason === 'no-scan') && live) {
        timer = setTimeout(() => setRetries((count) => count + 1), SUPERSEDED_RETRY_MS)
      }
    })
    return () => {
      live = false
      if (timer) {
        clearTimeout(timer)
      }
    }
  }, [applying, launchId, retries, settled, signature, turnEndedAt, workspaceKey])
}

export type WizardSetupChat = {
  view: WorkspaceSetupChatView
  /** The session's hidden tab, drawn by the panel's surface. */
  tabId: string | null
  /** The step that shows the chat (Start, Rules); null on other steps and while applying. */
  step: 'start' | 'repositories' | 'rules' | 'skills' | null
  /** An empty folder has nothing to continue with: Describe with … is Start's way forward until a chat exists. */
  describeFirst: boolean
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
  useRulePlanAutoMerge(workspaceKey, view, session.apply !== null)
  useSkillPlanAutoMerge(workspaceKey, view, session.apply !== null)
  useRepositoriesPlanAutoMerge(
    workspaceKey,
    view,
    shown && stepId === 'repositories' && !session.apply
  )
  const step = session.apply === null && isSetupChatStep(stepId) ? stepId : null
  const describeFirst =
    step === 'start' &&
    session.chat === null &&
    scannedRepos(session).length === 0 &&
    view.refusal === null &&
    workspaceSetupChatAvailability(workspaceKey) === null
  return { view, tabId, step, describeFirst }
}
