// Project Setup's agent session (spec 3.2, 3.5, 3.12; Step 6C): launch with Orca's prompts, send member messages and
// Change AI. Stopping is disposeWorkspaceSetupChat (Cancel, Apply); plans merge only on review (workspace-setup-chat-review).
import { buildLaunchedChat } from './workspace-setup-launched-chat'
import { useAppStore } from '@/store'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { waitForOwnedAgentStart } from '@/lib/agent-session/owned/owned-agent-session-messaging'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import type { OwnedAgentSessionLaunch } from '@/lib/agent-session/owned/owned-agent-session'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import {
  buildRulePlanPrompt,
  buildSetupChatHandoverPrompt,
  buildSetupPlanPrompt,
  type SetupChatDraftKind
} from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import type { WorkspaceSetupChatRefusal } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import { buildSkillPlanPrompt } from '../../../../../../shared/workspace-kit/setup-chat-skill-prompt'
import { snapshotSetupDraftBaseline } from './workspace-setup-draft-observe'
import { watchWorkspaceSetupAgentTurns } from './workspace-setup-draft-reader'
import { disposeWorkspaceSetupChat, launchWorkspaceSetupSession } from './workspace-setup-session'
import { runSetupChatExclusive } from './workspace-setup-chat-lock'
import { clearPendingChatText } from './workspace-setup-session-patch'
import {
  deliverSetupChat,
  recordTeamDocsSent,
  teamDocsCarried
} from './workspace-setup-chat-deliver'
import type { RulesPromptTeamDocs } from '../../../../../../shared/workspace-kit/setup-chat-team-docs-lines'
import type { WorkspaceSetupReviewExpected } from './workspace-setup-chat-review'
import {
  chosenAgent,
  clearRefusal,
  contextFor,
  hasLiveSession,
  ownerOf,
  launchFailure,
  ownedDraftPaths,
  stillSetup,
  refuse,
  pickedLaunchOptions,
  rulesPromptInput,
  readRepoVisibilities,
  setupPromptInput,
  skillsPromptInput,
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
  skillsStarted: boolean,
  promptNonce: string,
  ownTurn: boolean,
  /** The team docs the prompt's rules part lists (3.5); null when it has none. */
  rulesTeamDocs: RulesPromptTeamDocs | null,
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
    const chat = buildLaunchedChat({
      previous: session.chat,
      pendingDescription: pending,
      agent,
      launch,
      rulesStarted,
      skillsStarted,
      baseline,
      promptNonce,
      ownTurn,
      rulesTeamDocs
    })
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
  clearPendingChatText(workspaceKey, setupId, { rules: rulesStarted, skills: skillsStarted })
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
  /** The skills prompt starts the session (3.6b); `message` is the member's first words. */
  skills?: { message: string | null }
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
  const setup = {
    ...setupPromptInput(context, await readRepoVisibilities(context)),
    promptNonce
  }
  const previous = context.session.chat
  const handoverRules =
    rules ?? (previous?.rulesStarted ? await rulesPromptInput(context, []) : null)
  const skills = options.skills
    ? {
        ...skillsPromptInput(context, options.skills.message),
        promptNonce
      }
    : null
  const prompt = previous
    ? buildSetupChatHandoverPrompt({
        previousAgentLabel: isTuiAgent(previous.agent)
          ? getAgentLabel(previous.agent)
          : previous.agent,
        drafts: ownedDraftPaths(context.session),
        setup,
        rules: handoverRules
      })
    : skills
      ? buildSkillPlanPrompt(skills)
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
    skills !== null,
    promptNonce,
    // The member's own words in a launch (typed rules or a chip) make its first turn theirs.
    !options.rules?.chatRules.some((rule) => rule.trim() !== ''),
    handoverRules?.teamDocs ?? null,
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
  if (message.kind === 'start-skills' && !hasLiveSession(workspaceKey, context.root)) {
    // A recorded session is relaunched from its drafts first; the skills prompt then goes into it.
    if (context.session.chat) {
      const relaunched = await startWorkspaceSetupChat(workspaceKey)
      return relaunched.ok ? sendWorkspaceSetupChat(workspaceKey, message, options) : relaunched
    }
    return startWorkspaceSetupChat(workspaceKey, {
      skills: { message: message.text ?? null },
      ...(options.manualFor ? { manualFor: options.manualFor } : {})
    })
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
  // Claimed before sending, so a chip and the idle update never both carry one change; a refused send gives it back.
  const carried = teamDocsCarried(context, message)
  if (!carried) {
    return { ok: true }
  }
  const teamDocs = carried.signature
  const priorTeamDocs = context.session.chat?.teamDocsSent ?? null
  recordTeamDocsSent(workspaceKey, teamDocs)
  const result = await deliverSetupChat(workspaceKey, context, message, options)
  if (!result.ok && result.refusal.reason !== 'manual-delivery' && teamDocs !== null) {
    recordTeamDocsSent(workspaceKey, priorTeamDocs)
  }
  return result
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
  const rules = previous.rulesStarted ? await rulesPromptInput(context, []) : null
  const prompt = buildSetupChatHandoverPrompt({
    previousAgentLabel: isTuiAgent(previous.agent) ? getAgentLabel(previous.agent) : previous.agent,
    drafts: ownedDraftPaths(context.session),
    setup: { ...setupPromptInput(context, await readRepoVisibilities(context)), promptNonce },
    rules
  })
  return launchAndRecord(
    workspaceKey,
    context,
    agent,
    prompt,
    'change-ai',
    false,
    false,
    promptNonce,
    true,
    rules?.teamDocs ?? null
  )
}
