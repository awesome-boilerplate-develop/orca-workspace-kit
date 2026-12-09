import { useAppStore } from '@/store'
import {
  readOwnedAgentSessionStatus,
  subscribeOwnedAgentTurnEnded,
  type OwnedAgentSessionPhase
} from '@/lib/agent-session/owned/owned-agent-session-messaging'
import { parseSetupChatPlanFile } from '../../../../../../shared/workspace-kit/setup-chat-plan-file'
import type { SetupChatDraftKind } from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import {
  NOT_TEXT_ISSUE,
  attributeSetupDrafts,
  sameSetupChatReadPin,
  setupDraftChangedSinceBaseline,
  wrongDraftKindIssue,
  type SetupChatDraftRead,
  type SetupChatReadPin,
  type SetupDraftBaseline,
  type SetupDraftFileName,
  type SetupDraftHostRead
} from '../../../../../../shared/workflow/workspace-setup-chat-drafts'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupChatLive } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import {
  resolveWorkspaceSetupRoot,
  selectWorkspaceSetupSession,
  type WorkspaceSetupRoot
} from '../engine/workspace-setup-root'
import { draftObservation, readSetupDrafts } from './workspace-setup-draft-observe'
import { workspaceSetupSessionOwner } from './workspace-setup-session'

const DRAFT_FILES: Record<SetupChatDraftKind, SetupDraftFileName> = {
  'setup-plan': 'setup-plan.json',
  'rule-plan': 'rule-plan.json',
  'skill-plan': 'skill-plan.json'
}
const DRAFT_KINDS: readonly SetupChatDraftKind[] = ['setup-plan', 'rule-plan', 'skill-plan']
const WATCH_DEBOUNCE_MS = 250

/** The setup, launch and host a session's reads belong to; null without a chat. */
export function setupChatReadPin(
  session: Pick<WorkspaceSetupSession, 'setupId' | 'chat'> | null,
  root: Pick<WorkspaceSetupRoot, 'executionHostId'> | null
): SetupChatReadPin | null {
  return session?.chat && root
    ? {
        setupId: session.setupId,
        launchId: session.chat.launchId,
        executionHostId: root.executionHostId
      }
    : null
}

function draftRead(
  kind: SetupChatDraftKind,
  file: SetupDraftHostRead,
  baseline: SetupDraftBaseline,
  roles: readonly string[],
  base: Pick<SetupChatDraftRead<unknown>, 'readAt' | 'agentTurnId' | 'pin'>
): SetupChatDraftRead<unknown> {
  const empty = { ...base, plan: null, issues: [], signature: null }
  if (file.status === 'missing' || file.status === 'too-large') {
    return { ...empty, status: file.status }
  }
  if (file.status === 'unreadable') {
    return { ...empty, status: 'unreadable', message: file.message }
  }
  const signature = file.signature
  // Unchanged since before the chat: nothing to show yet (display only; ownership is attribution's).
  if (!setupDraftChangedSinceBaseline(baseline[DRAFT_FILES[kind]], signature)) {
    return { ...empty, status: 'stale', signature }
  }
  if (file.text === null) {
    return { ...empty, signature, status: 'invalid', issues: [NOT_TEXT_ISSUE] }
  }
  // The agent may have skipped `orca workspace-setup check`: the same shared schema decides here.
  const parsed = parseSetupChatPlanFile(file.text, roles)
  if (!parsed.ok) {
    return { ...empty, signature, status: 'invalid', issues: parsed.issues }
  }
  const wrongKind = wrongDraftKindIssue(kind, parsed.value.kind)
  return wrongKind
    ? { ...empty, signature, status: 'invalid', issues: [wrongKind] }
    : { ...empty, signature, status: 'valid', plan: parsed.value }
}

function sameRead(
  left: SetupChatDraftRead<unknown> | undefined,
  right: SetupChatDraftRead<unknown>
): boolean {
  return (
    left !== undefined &&
    left.status === right.status &&
    left.signature === right.signature &&
    left.agentTurnId === right.agentTurnId &&
    left.message === right.message &&
    sameSetupChatReadPin(left.pin, right.pin)
  )
}

/** Latest read started per workspace: an older read that finishes later never overwrites a newer one. */
const readGenerations = new Map<string, number>()

/** `current`: this read was the latest and its setup and launch were still the session's when it finished. */
export type SetupDraftsRead = {
  current: boolean
  pin: SetupChatReadPin
  drafts: WorkspaceSetupChatLive['drafts']
}

const AGENT_TURN_PHASES: ReadonlySet<OwnedAgentSessionPhase> = new Set(['working', 'needs-input'])

function agentTurnRunning(workspaceKey: string, root: WorkspaceSetupRoot): boolean {
  const owner = workspaceSetupSessionOwner(workspaceKey, root.executionHostId)
  return AGENT_TURN_PHASES.has(readOwnedAgentSessionStatus(useAppStore.getState(), owner).phase)
}

/**
 * Reads both agent drafts on the root's host, re-validates each plan with the shared schema, and publishes the
 * result pinned to the setup and launch it was made for. `agentTurn`: this launch's agent just finished a turn;
 * only such a read, or one taken while the agent's turn runs from start to finish, attributes the versions it saw to
 * the agent (what Cancel and Apply may delete). Reads while the agent is idle never do.
 */
export async function readWorkspaceSetupDrafts(
  workspaceKey: string,
  options: { agentTurn?: boolean } = {}
): Promise<SetupDraftsRead | null> {
  const session = selectWorkspaceSetupSession(workspaceKey)
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  const pin = setupChatReadPin(session, root)
  if (!session?.chat || !root || !pin) {
    forgetWorkspaceSetupDraftReads(workspaceKey)
    return null
  }
  const generation = (readGenerations.get(workspaceKey) ?? 0) + 1
  readGenerations.set(workspaceKey, generation)
  const owner = workspaceSetupSessionOwner(workspaceKey, root.executionHostId)
  const agentTurnId = readOwnedAgentSessionStatus(useAppStore.getState(), owner).turnEndedAt
  const runningBefore = agentTurnRunning(workspaceKey, root)
  const files = await readSetupDrafts(root)
  const current = selectWorkspaceSetupSession(workspaceKey)
  const currentPin = setupChatReadPin(current, resolveWorkspaceSetupRoot(workspaceKey))
  if (
    readGenerations.get(workspaceKey) !== generation ||
    !current?.chat ||
    !currentPin ||
    !sameSetupChatReadPin(currentPin, pin)
  ) {
    return { current: false, pin, drafts: {} }
  }
  const store = useAppStore.getState()
  if (options.agentTurn === true || (runningBefore && agentTurnRunning(workspaceKey, root))) {
    const claims = attributeSetupDrafts(
      current.chat.baseline,
      {
        'setup-plan.json': draftObservation(files['setup-plan.json']),
        'rule-plan.json': draftObservation(files['rule-plan.json']),
        'skill-plan.json': draftObservation(files['skill-plan.json'])
      },
      current.draftFiles
    )
    if (JSON.stringify(claims) !== JSON.stringify(current.draftFiles)) {
      // Saved at once: Cancel after a restart must still know which versions are the agent's.
      store.updateWorkspaceSetupChat(workspaceKey, (latest) => ({
        chat: latest.chat,
        draftFiles: claims
      }))
    }
  }
  const base = { readAt: Date.now(), agentTurnId, pin }
  const { baseline } = current.chat
  const roles = current.draft.roles
  const reads = {
    'setup-plan': draftRead('setup-plan', files['setup-plan.json'], baseline, roles, base),
    'rule-plan': draftRead('rule-plan', files['rule-plan.json'], baseline, roles, base),
    'skill-plan': draftRead('skill-plan', files['skill-plan.json'], baseline, roles, base)
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: draftRead checked each file's kind against its name.
  const drafts = reads as WorkspaceSetupChatLive['drafts']
  store.setWorkspaceSetupChatLive(workspaceKey, (live) => {
    const next = { ...live.drafts }
    let changed = false
    for (const kind of DRAFT_KINDS) {
      if (!sameRead(live.drafts[kind], reads[kind])) {
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: draftRead checked the file's kind against `kind`.
        next[kind] = reads[kind] as never
        changed = true
      }
    }
    return changed ? { ...live, drafts: next } : live
  })
  return { current: true, pin, drafts }
}

/** A read (never attributing) that gives up after `timeoutMs`: cleanup must not wait on an unreachable host. */
export function readWorkspaceSetupDraftsWithin(
  workspaceKey: string,
  timeoutMs: number
): Promise<SetupDraftsRead | null> {
  return Promise.race([
    readWorkspaceSetupDrafts(workspaceKey).catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))
  ])
}

type PendingRead = { timer: ReturnType<typeof setTimeout>; agentTurn: boolean }
const pendingReads = new Map<string, PendingRead>()

/** Debounced read; a turn end among the merged triggers keeps the read attributing. */
export function scheduleWorkspaceSetupDraftRead(workspaceKey: string, agentTurn = false): void {
  const pending = pendingReads.get(workspaceKey)
  if (pending) {
    clearTimeout(pending.timer)
  }
  const merged = agentTurn || (pending?.agentTurn ?? false)
  pendingReads.set(workspaceKey, {
    agentTurn: merged,
    timer: setTimeout(() => {
      pendingReads.delete(workspaceKey)
      void readWorkspaceSetupDrafts(workspaceKey, { agentTurn: merged }).catch((error: unknown) =>
        console.warn('[workspace-setup] draft read failed', error)
      )
    }, WATCH_DEBOUNCE_MS)
  })
}

/** Runs a pending turn-end read now (before a stop), so the agent's last finished turn is still attributed. */
export async function flushWorkspaceSetupTurnRead(workspaceKey: string): Promise<void> {
  const pending = pendingReads.get(workspaceKey)
  if (!pending?.agentTurn) {
    return
  }
  clearTimeout(pending.timer)
  pendingReads.delete(workspaceKey)
  await readWorkspaceSetupDrafts(workspaceKey, { agentTurn: true }).catch(() => null)
}

/** Turn-end watches per workspace: they live with the setup session's launch, not with the screen. */
const turnWatches = new Map<string, { launchId: string; stop: () => void }>()

/** Attributes the agent's output at each turn end of the session's current launch, mounted or not. */
export function watchWorkspaceSetupAgentTurns(workspaceKey: string): void {
  const session = selectWorkspaceSetupSession(workspaceKey)
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  const launchId = session?.chat?.launchId
  if (!launchId || !root || turnWatches.get(workspaceKey)?.launchId === launchId) {
    return
  }
  turnWatches.get(workspaceKey)?.stop()
  const stop = subscribeOwnedAgentTurnEnded(
    workspaceSetupSessionOwner(workspaceKey, root.executionHostId),
    () => scheduleWorkspaceSetupDraftRead(workspaceKey, true)
  )
  turnWatches.set(workspaceKey, { launchId, stop })
}

/** The session ended (Cancel, Apply, removal): its pending reads, read order and turn watch go with it. */
export function forgetWorkspaceSetupDraftReads(workspaceKey: string): void {
  const pending = pendingReads.get(workspaceKey)
  if (pending) {
    clearTimeout(pending.timer)
    pendingReads.delete(workspaceKey)
  }
  readGenerations.delete(workspaceKey)
  turnWatches.get(workspaceKey)?.stop()
  turnWatches.delete(workspaceKey)
}

// A removed workspace or a finished setup leaves no timer, read generation or turn watch behind.
useAppStore.subscribe((state, previous) => {
  if (state.workspaceSetupByWorkspace === previous.workspaceSetupByWorkspace) {
    return
  }
  const keys = new Set([...readGenerations.keys(), ...pendingReads.keys(), ...turnWatches.keys()])
  for (const key of keys) {
    if (!state.workspaceSetupByWorkspace[key]?.chat) {
      forgetWorkspaceSetupDraftReads(key)
    }
  }
})
