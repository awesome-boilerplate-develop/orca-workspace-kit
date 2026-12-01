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
import { ownedAgentSessionDefaultSurface } from '@/lib/agent-session/owned/owned-agent-session'
import {
  useWorkspaceSetupChat,
  type WorkspaceSetupChatView
} from '../setup-session/workspace-setup-chat-view'
import {
  useWorkspaceSetupSessionTabId,
  workspaceSetupSessionOwner
} from '../setup-session/workspace-setup-session'
import { useWorkspaceSetupDraftWatch } from '../setup-session/use-workspace-setup-draft-watch'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import { useAppStore } from '@/store'
import { readOwnedAgentSessionStatus } from '@/lib/agent-session/owned/owned-agent-session-messaging'
import {
  requestRuleSuggestions,
  reviewWorkspaceRulePlan,
  ruleSuggestionsRequested
} from '../setup-session/workspace-setup-chat-review'
import { scannedRepos } from '../wizard/StartStep'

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
  useEffect(() => {
    if (!active || stepId !== 'rules' || !autoSend || relaunch !== null) {
      return
    }
    if (workspaceSetupChatAvailability(workspaceKey) === null) {
      void sendQueuedSetupChatRules(workspaceKey, { explicit: false })
    }
  }, [active, autoSend, relaunch, stepId, workspaceKey])
}

/** The agent is between turns (a terminal agent without status reports never leaves `starting`). */
export function setupChatTurnOver(view: Pick<WorkspaceSetupChatView, 'phase' | 'chat'>): boolean {
  return view.phase !== 'working' && !(view.phase === 'starting' && view.chat?.surface === 'chat')
}

function editingRulesTable(): boolean {
  const active = document.activeElement
  return active instanceof HTMLInputElement && active.closest('[data-setup-rules-table]') !== null
}

/** The agent is still between the same turns it was when the read started: a merge of that read may land. */
function stillSettledAt(workspaceKey: string, turnEndedAt: number | null): boolean {
  const status = readOwnedAgentSessionStatus(
    useAppStore.getState(),
    workspaceSetupSessionOwner(workspaceKey)
  )
  return status.phase !== 'working' && status.turnEndedAt === turnEndedAt
}

const SUPERSEDED_RETRY_MS = 500
/** How long a Suggest rules request holds background merges for its own turn. */
const SUGGEST_WAIT_MS = 10 * 60_000

/**
 * 3.5: the Rules table takes the latest valid rule plan once the agent's turn ends (6A merge, the member's edits
 * win). A rename or `when` being typed in the table holds it until that field loses focus. A revision counts as
 * merged only after a read and merge that landed; one superseded (rewritten, or the agent's turn moved during the
 * read) is retried on the latest settled read. Suggestions start ticked only for the settled turn that answers the
 * member's Suggest rules; that request ends with the turn. Nothing merges once Apply has started (`applying`).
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
  const suggest = useAppStore(
    (state) => state.workspaceSetupChatLiveByWorkspace[workspaceKey]?.suggestRequest ?? null
  )
  const merged = useRef<string | null>(null)
  const [retries, setRetries] = useState(0)
  useEffect(() => {
    if (applying || !settled || !launchId) {
      return undefined
    }
    const answersSuggest =
      suggest !== null && ruleSuggestionsRequested(workspaceKey, launchId, turnEndedAt)
    // The turn Suggest rules started has not reported its end yet (the phase can settle before the stamp lands):
    // wait for it rather than merge its plan as unsolicited.
    if (suggest !== null && !answersSuggest && Date.now() - suggest.at < SUGGEST_WAIT_MS) {
      return undefined
    }
    const target = signature
      ? `${launchId}:${signature}`
      : answersSuggest
        ? `${launchId}:suggest`
        : null
    // No ready revision and no Suggest turn to answer: nothing to merge. (The turn answering Suggest rules always
    // reads the file itself: the watcher's read of its plan may not have landed yet.)
    if (!target || merged.current === target) {
      return undefined
    }
    if (editingRulesTable()) {
      const onBlur = (): void => setRetries((count) => count + 1)
      document.addEventListener('focusout', onBlur, { once: true })
      return () => document.removeEventListener('focusout', onBlur)
    }
    let live = true
    let timer: ReturnType<typeof setTimeout> | null = null
    void reviewWorkspaceRulePlan(workspaceKey, {
      includeSuggestions: answersSuggest,
      settled: () => stillSettledAt(workspaceKey, turnEndedAt)
    }).then((result) => {
      if (result.ok) {
        merged.current = signature ? target : null
      }
      // The Suggest turn is answered once its plan merged, or once the file shows it brought none.
      if (
        answersSuggest &&
        (result.ok || result.reason === 'no-plan' || result.reason === 'invalid')
      ) {
        requestRuleSuggestions(workspaceKey, null)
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
  }, [applying, launchId, retries, settled, signature, suggest, turnEndedAt, workspaceKey])
}

export type WizardSetupChat = {
  view: WorkspaceSetupChatView
  /** The session's hidden tab, drawn by the panel's surface. */
  tabId: string | null
  /** The step that shows the chat (Start, Rules); null on other steps and while applying. */
  step: 'start' | 'rules' | null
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
  const step = session.apply === null && isSetupChatStep(stepId) ? stepId : null
  const describeFirst =
    step === 'start' &&
    session.chat === null &&
    scannedRepos(session).length === 0 &&
    view.refusal === null &&
    workspaceSetupChatAvailability(workspaceKey) === null
  return { view, tabId, step, describeFirst }
}
