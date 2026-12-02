// Project Setup's agent session (spec 3.2, 3.5, 3.12; Step 6C): launch with Orca's prompts, send member messages and
// Change AI. Stopping is disposeWorkspaceSetupChat (Cancel, Apply); plans merge only on review (workspace-setup-chat-review).
import { useAppStore } from '@/store'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import {
  sendToOwnedAgentSession,
  waitForOwnedAgentStart
} from '@/lib/agent-session/owned/owned-agent-session-messaging'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import {
  ownedAgentSessionSurface,
  type OwnedAgentSessionLaunch
} from '@/lib/agent-session/owned/owned-agent-session'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import {
  buildRulePlanPrompt,
  buildSetupChatHandoverPrompt,
  buildSetupPlanPrompt,
  type SetupChatDraftKind
} from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import { WORKSPACE_SETUP_DRAFT_DIR } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import type {
  WorkspaceSetupChat,
  WorkspaceSetupSession
} from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupChatRefusal } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import { snapshotSetupDraftBaseline } from './workspace-setup-draft-observe'
import { watchWorkspaceSetupAgentTurns } from './workspace-setup-draft-reader'
import { disposeWorkspaceSetupChat, launchWorkspaceSetupSession } from './workspace-setup-session'
import { runSetupChatExclusive } from './workspace-setup-chat-lock'
import { setupChatMessageText } from './workspace-setup-chat-message-text'
import { patchWorkspaceSetupSession } from './workspace-setup-session-patch'
import {
  workspaceSetupPlanStillCurrent,
  type WorkspaceSetupReviewExpected
} from './workspace-setup-chat-review'
import {
  chosenAgent,
  clearRefusal,
  contextFor,
  hasLiveSession,
  ownerOf,
  refuse,
  pickedLaunchOptions,
  rulesPromptInput,
  setupPromptInput,
  workspaceSetupChatAvailability,
  type SetupChatContext,
  type WorkspaceSetupChatMessage,
  type WorkspaceSetupChatResult
} from './workspace-setup-chat-context'

export { disposeWorkspaceSetupChat } from './workspace-setup-session'
export {
  workspaceSetupChatAvailability,
  type WorkspaceSetupChatMessage,
  type WorkspaceSetupChatResult
} from './workspace-setup-chat-context'

const START_VERDICT_WAIT_MS = 30_000

function stillSetup(workspaceKey: string, setupId: string): boolean {
  return useAppStore.getState().workspaceSetupByWorkspace[workspaceKey]?.setupId === setupId
}

function launchFailure(
  action: WorkspaceSetupChatRefusal['action'],
  failureReason: string | null | undefined
): WorkspaceSetupChatRefusal {
  return failureReason === 'notSignedIn'
    ? { action, reason: 'not-signed-in' }
    : { action, reason: 'launch-failed', ...(failureReason ? { message: failureReason } : {}) }
}

/**
 * Launches the owned session and records it in the 5A session (persisted at once, so a restart keeps it). Runs
 * inside the workspace's setup lock; a setup cancelled or replaced meanwhile gets nothing left running. Waits for
 * the chat's launch verdict, so a refused start (not signed in) is a typed refusal, and Start after sign-in retries.
 */
async function launchAndRecord(
  workspaceKey: string,
  context: SetupChatContext,
  agent: TuiAgent,
  prompt: string,
  action: WorkspaceSetupChatRefusal['action'],
  rulesStarted: boolean,
  promptNonce: string,
  manualFor?: WorkspaceSetupChatRefusal['manualFor']
): Promise<WorkspaceSetupChatResult> {
  const { setupId } = context.session
  // The two artifacts before the agent ever runs: never the agent's (kept on Cancel); unreadable ones claim nothing.
  const baseline =
    context.session.chat?.baseline ?? (await snapshotSetupDraftBaseline(context.root))
  if (!stillSetup(workspaceKey, setupId)) {
    return refuse(workspaceKey, { action, reason: 'cancelled' })
  }
  const launch: OwnedAgentSessionLaunch = await launchWorkspaceSetupSession({
    workspaceKey,
    executionHostId: context.root.executionHostId,
    agent,
    prompt,
    chatSessionOptions: pickedLaunchOptions(context.session, agent)
  })
  if (!launch.ok) {
    return refuse(workspaceKey, {
      action,
      reason: launch.reason,
      ...(launch.message ? { message: launch.message } : {})
    })
  }
  if (!stillSetup(workspaceKey, setupId)) {
    await disposeWorkspaceSetupChat(workspaceKey, context.root.executionHostId)
    return refuse(workspaceKey, { action, reason: 'cancelled' })
  }
  const store = useAppStore.getState()
  const pending = contextFor(workspaceKey)?.session.pendingDescription
  store.updateWorkspaceSetupChat(workspaceKey, (session) => {
    const previous = session.chat
    const description = pending ?? previous?.description
    const chat: WorkspaceSetupChat = {
      agent,
      surface: launch.surface,
      tabId: launch.tabId,
      launchId: createNonSecureContextUuid(),
      launchedAt: Date.now(),
      rulesStarted: rulesStarted || (previous?.rulesStarted ?? false),
      baseline: previous?.baseline ?? baseline,
      setupPlanNotes: previous?.setupPlanNotes ?? [],
      reviewed: previous?.reviewed ?? { setupPlan: null, rulePlan: null },
      promptNonce,
      ...(description ? { description } : {})
    }
    return { chat, draftFiles: session.draftFiles }
  })
  // A new launch makes earlier reads another agent's: the view empties and the watch catches up for this one.
  store.setWorkspaceSetupChatLive(workspaceKey, (live) => ({ ...live, drafts: {} }))
  watchWorkspaceSetupAgentTurns(workspaceKey)
  const verdict = await waitForOwnedAgentStart(
    ownerOf(workspaceKey, context.root),
    START_VERDICT_WAIT_MS
  )
  if (verdict.state === 'failed') {
    return refuse(workspaceKey, launchFailure(action, verdict.status.failureReason))
  }
  // The agent has the description now (its prompt, or the prompt shown to paste): the attempt is done.
  patchWorkspaceSetupSession(workspaceKey, setupId, (session) =>
    session.pendingDescription ? { pendingDescription: null } : null
  )
  if (launch.surface === 'terminal') {
    // Phase 1: Orca never types into a terminal agent during setup (no paste, no Enter); the member pastes it.
    return refuse(workspaceKey, {
      action,
      reason: 'manual-delivery',
      undelivered: prompt,
      ...(manualFor ? { manualFor } : {})
    })
  }
  clearRefusal(workspaceKey)
  // `starting`: published, but the agent has not proven its start yet; a later refusal shows through the status.
  return { ok: true, state: verdict.state }
}

function ownedDraftPaths(session: WorkspaceSetupSession): string[] {
  return session.draftFiles.map((claim) => `${WORKSPACE_SETUP_DRAFT_DIR}/${claim.name}`)
}

/**
 * Start (3.2): the chosen agent at the workspace root with the setup prompt (or the rules prompt for `organize`).
 * A live session is kept as it is. A recorded session whose process is gone (exited, not restorable) is started
 * again and told to continue from its drafts.
 */
export function startWorkspaceSetupChat(
  workspaceKey: string,
  options: StartOptions = {}
): Promise<WorkspaceSetupChatResult> {
  return runSetupChatExclusive(workspaceKey, () => startUnlocked(workspaceKey, options))
}

type StartOptions = {
  rules?: { chatRules: string[] }
  /** Launch again even though a session is recorded live (Restart after a terminal agent exited to its shell). */
  restart?: boolean
  manualFor?: WorkspaceSetupChatRefusal['manualFor']
}

async function startUnlocked(
  workspaceKey: string,
  options: StartOptions
): Promise<WorkspaceSetupChatResult> {
  const unavailable = workspaceSetupChatAvailability(workspaceKey)
  const context = contextFor(workspaceKey)
  if (unavailable || !context) {
    return refuse(workspaceKey, unavailable ?? { action: 'start', reason: 'no-root' })
  }
  if (!options.restart && hasLiveSession(workspaceKey, context.root)) {
    return { ok: true }
  }
  const agent = chosenAgent(context.session)
  if (!agent) {
    return refuse(workspaceKey, { action: 'start', reason: 'no-agent' })
  }
  // One marker nonce per launch, recorded with it: only this prompt folds in the transcript (3.2).
  const promptNonce = createNonSecureContextUuid()
  const rules = options.rules
    ? { ...(await rulesPromptInput(context, options.rules.chatRules)), promptNonce }
    : null
  const setup = { ...setupPromptInput(context), promptNonce }
  const previous = context.session.chat
  const prompt = previous
    ? buildSetupChatHandoverPrompt({
        previousAgentLabel: isTuiAgent(previous.agent)
          ? getAgentLabel(previous.agent)
          : previous.agent,
        drafts: ownedDraftPaths(context.session),
        setup,
        rules: rules ?? (previous.rulesStarted ? await rulesPromptInput(context, []) : null)
      })
    : rules
      ? buildRulePlanPrompt(rules)
      : buildSetupPlanPrompt(setup)
  return launchAndRecord(
    workspaceKey,
    context,
    agent,
    prompt,
    'start',
    rules !== null,
    promptNonce,
    options.manualFor
  )
}

/** Sends one message into the session (the chat's own send, or the agent's terminal input). */
export async function sendWorkspaceSetupChat(
  workspaceKey: string,
  message: WorkspaceSetupChatMessage,
  options: {
    manualFor?: WorkspaceSetupChatRefusal['manualFor']
    /** Answers: the plan revision their questions came from; a rewritten one sends nothing (`plan-changed`). */
    expectedPlan?: { kind: SetupChatDraftKind } & WorkspaceSetupReviewExpected
  } = {}
): Promise<WorkspaceSetupChatResult> {
  const context = contextFor(workspaceKey)
  if (!context) {
    return refuse(workspaceKey, { action: 'send', reason: 'no-root' })
  }
  if (!hasLiveSession(workspaceKey, context.root)) {
    // Organize is allowed to start the session with the rules prompt; other messages need one running.
    return message.kind === 'organize-rules'
      ? startWorkspaceSetupChat(workspaceKey, {
          rules: { chatRules: message.chatRules ?? [] },
          ...(options.manualFor ? { manualFor: options.manualFor } : {})
        })
      : refuse(workspaceKey, { action: 'send', reason: 'no-session' })
  }
  const text = await setupChatMessageText(workspaceKey, context, message)
  if (typeof text !== 'string') {
    return refuse(workspaceKey, text)
  }
  if (text.trim() === '') {
    return refuse(workspaceKey, { action: 'send', reason: 'empty-message' })
  }
  const expected = options.expectedPlan
  if (expected && !(await workspaceSetupPlanStillCurrent(workspaceKey, expected.kind, expected))) {
    // Not stored as the chat's refusal: the questions' own place says the plan changed.
    return { ok: false, refusal: { action: 'send', reason: 'plan-changed' } }
  }
  const owner = ownerOf(workspaceKey, context.root)
  const markRulesStarted = (): void => {
    if (message.kind === 'organize-rules') {
      useAppStore.getState().updateWorkspaceSetupChat(workspaceKey, (session) => ({
        chat: session.chat ? { ...session.chat, rulesStarted: true } : null,
        draftFiles: session.draftFiles
      }))
    }
  }
  if (ownedAgentSessionSurface(useAppStore.getState(), owner) === 'terminal') {
    markRulesStarted()
    // Phase 1: setup never types into a terminal agent; the member pastes the message (Copy message).
    return refuse(workspaceKey, {
      action: 'send',
      reason: 'manual-delivery',
      undelivered: text,
      ...(options.manualFor ? { manualFor: options.manualFor } : {})
    })
  }
  // Native chat only: the structured send keeps the host's guards (approval menus, sendable status).
  const sent = await sendToOwnedAgentSession(owner, text)
  if (sent.status !== 'sent' && sent.status !== 'unconfirmed') {
    return refuse(workspaceKey, { action: 'send', reason: 'send-refused', message: sent.status })
  }
  markRulesStarted()
  clearRefusal(workspaceKey)
  return { ok: true, delivery: sent.status === 'sent' ? 'sent' : 'unconfirmed' }
}

/**
 * Change AI (3.1): the member's new agent replaces the session (6B stops the old one first) and is told where the
 * current drafts are. Without a session it only records the choice.
 */
export function changeWorkspaceSetupChatAgent(
  workspaceKey: string,
  agent: TuiAgent
): Promise<WorkspaceSetupChatResult> {
  return runSetupChatExclusive(workspaceKey, () => changeAgentUnlocked(workspaceKey, agent))
}

async function changeAgentUnlocked(
  workspaceKey: string,
  agent: TuiAgent
): Promise<WorkspaceSetupChatResult> {
  const before = contextFor(workspaceKey)
  if (!before) {
    return refuse(workspaceKey, { action: 'change-ai', reason: 'no-root' })
  }
  const store = useAppStore.getState()
  store.editWorkspaceSetupDraft(workspaceKey, {
    kind: 'agent',
    agent: { ...before.session.draft.agent, agentId: agent }
  })
  const previous = before.session.chat
  if (!previous) {
    return { ok: true }
  }
  if (previous.agent === agent && hasLiveSession(workspaceKey, before.root)) {
    return { ok: true }
  }
  const context = contextFor(workspaceKey)
  if (!context) {
    return refuse(workspaceKey, { action: 'change-ai', reason: 'no-root' })
  }
  const promptNonce = createNonSecureContextUuid()
  const prompt = buildSetupChatHandoverPrompt({
    previousAgentLabel: isTuiAgent(previous.agent) ? getAgentLabel(previous.agent) : previous.agent,
    drafts: ownedDraftPaths(context.session),
    setup: { ...setupPromptInput(context), promptNonce },
    rules: previous.rulesStarted ? await rulesPromptInput(context, []) : null
  })
  return launchAndRecord(workspaceKey, context, agent, prompt, 'change-ai', false, promptNonce)
}
