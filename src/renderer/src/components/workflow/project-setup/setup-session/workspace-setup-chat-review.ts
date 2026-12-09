// Review plan → (3.2) and the Rules table (3.5): the agent's valid plan merges into the draft (Review, Continue, Rules turn end).
import { useAppStore } from '@/store'
import type { RulePlan } from '../../../../../../shared/workspace-kit/rule-plan-schema'
import type { SetupPlan } from '../../../../../../shared/workspace-kit/setup-plan-schema'
import type { SkillPlan } from '../../../../../../shared/workspace-kit/skill-plan-schema'
import type { SetupChatDraftKind } from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import {
  mergeSetupPlanIntoDraft,
  type SetupPlanMergeNote
} from '../../../../../../shared/workflow/workspace-setup-chat-plan'
import {
  mergeRulePlan,
  ownTurnEnded,
  ruleSuggestionsAsked
} from '../../../../../../shared/workflow/workspace-setup-chat-rule-plan'
import {
  sameSetupChatReadPin,
  type SetupChatDraftRead,
  type SetupChatReadPin
} from '../../../../../../shared/workflow/workspace-setup-chat-drafts'
import {
  resolveWorkspaceSetupRoot,
  selectWorkspaceSetupSession
} from '../engine/workspace-setup-root'
import { readWorkspaceSetupDrafts, setupChatReadPin } from './workspace-setup-draft-reader'
import { runSetupChatExclusive } from './workspace-setup-chat-lock'
import { workspaceSetupApplyFrozen } from '../engine/workspace-setup-apply-state'

type PlanOf<K extends SetupChatDraftKind> = K extends 'setup-plan'
  ? SetupPlan
  : K extends 'rule-plan'
    ? RulePlan
    : SkillPlan

/**
 * `superseded`: the setup, its agent launch, a newer read or (for a background merge) the agent's turn changed while
 * the file was read; retry on the latest read. `applying`: Apply has started, so no plan merges any more.
 */
export type WorkspaceSetupReviewRefusal =
  | 'no-session'
  | 'no-plan'
  | 'invalid'
  | 'superseded'
  | 'applying'

/** How a rule plan merges: `settled` re-checks after the read that the agent is still between the same turns. */
export type RulePlanMergeRequest = {
  expected?: WorkspaceSetupReviewExpected
  /** The plan answers the member's request for suggestions: its new suggestions are written. */
  acceptSuggestions?: boolean
  settled?: () => boolean
}

/** The revision the member saw when pressing Review: another one (rewritten, or another launch) is `superseded`. */
export type WorkspaceSetupReviewExpected = { launchId: string; signature: string }

export type WorkspaceSetupPlanReview =
  | { ok: true; notes: SetupPlanMergeNote[] }
  | { ok: false; reason: WorkspaceSetupReviewRefusal }

function validPlan<P>(read: SetupChatDraftRead<P> | undefined): P | 'no-plan' | 'invalid' {
  if (
    !read ||
    read.status === 'missing' ||
    read.status === 'stale' ||
    read.status === 'unreadable'
  ) {
    return 'no-plan'
  }
  return read.status === 'valid' && read.plan !== null ? read.plan : 'invalid'
}

type FreshPlan<P> =
  | { ok: true; plan: P; read: SetupChatDraftRead<P>; pin: SetupChatReadPin }
  | { ok: false; reason: WorkspaceSetupReviewRefusal }

/**
 * The exact file on disk now, re-validated by this read and still pinned to the session's setup, launch and host;
 * never a cached read, which may be another launch's or older than the agent's last write.
 */
export async function freshPlan<K extends SetupChatDraftKind>(
  workspaceKey: string,
  kind: K,
  expected: WorkspaceSetupReviewExpected | undefined
): Promise<FreshPlan<PlanOf<K>>> {
  if (!selectWorkspaceSetupSession(workspaceKey)?.chat) {
    return { ok: false, reason: 'no-session' }
  }
  const result = await readWorkspaceSetupDrafts(workspaceKey)
  if (!result) {
    return { ok: false, reason: 'no-session' }
  }
  if (!result.current) {
    return { ok: false, reason: 'superseded' }
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the reader checked each file's kind against its name.
  const read = result.drafts[kind] as SetupChatDraftRead<PlanOf<K>> | undefined
  const plan = validPlan(read)
  if (plan === 'no-plan' || plan === 'invalid' || !read) {
    return { ok: false, reason: plan === 'invalid' ? 'invalid' : 'no-plan' }
  }
  if (
    expected &&
    (result.pin.launchId !== expected.launchId || read.signature !== expected.signature)
  ) {
    return { ok: false, reason: 'superseded' }
  }
  return { ok: true, plan, read, pin: result.pin }
}

/** The merge runs only if nothing replaced the setup or its launch since the read (the merge itself is synchronous). */
export function stillPinned(workspaceKey: string, pin: SetupChatReadPin): boolean {
  const current = setupChatReadPin(
    selectWorkspaceSetupSession(workspaceKey),
    resolveWorkspaceSetupRoot(workspaceKey)
  )
  return current !== null && sameSetupChatReadPin(current, pin)
}

/**
 * Whether the plan on disk is still exactly `expected` for the session's current launch: the same fresh read and pin
 * checks as Review, so answers go out only for the questions the member saw.
 */
export async function workspaceSetupPlanStillCurrent(
  workspaceKey: string,
  kind: SetupChatDraftKind,
  expected: WorkspaceSetupReviewExpected
): Promise<boolean> {
  const fresh = await freshPlan(workspaceKey, kind, expected)
  return fresh.ok && stillPinned(workspaceKey, fresh.pin)
}

/**
 * Review plan → (3.2): merges the agent's valid setup plan into the draft as a system change (6A merge: never over
 * a member's setting) and keeps the merge notes for the Start, Repositories and Docs steps. Only on this action.
 */
export function reviewWorkspaceSetupPlan(
  workspaceKey: string,
  expected?: WorkspaceSetupReviewExpected
): Promise<WorkspaceSetupPlanReview> {
  // Queued behind a Start or Change AI in flight: the merge reads the launch that replaced the old one.
  return runSetupChatExclusive(workspaceKey, () => reviewSetupPlanUnlocked(workspaceKey, expected))
}

async function reviewSetupPlanUnlocked(
  workspaceKey: string,
  expected: WorkspaceSetupReviewExpected | undefined
): Promise<WorkspaceSetupPlanReview> {
  if (workspaceSetupApplyFrozen(workspaceKey)) {
    return { ok: false, reason: 'applying' }
  }
  const fresh = await freshPlan(workspaceKey, 'setup-plan', expected)
  if (!fresh.ok) {
    return fresh
  }
  if (workspaceSetupApplyFrozen(workspaceKey)) {
    return { ok: false, reason: 'applying' }
  }
  if (!stillPinned(workspaceKey, fresh.pin)) {
    return { ok: false, reason: 'superseded' }
  }
  let notes: SetupPlanMergeNote[] = []
  const store = useAppStore.getState()
  store.updateWorkspaceSetupDraft(workspaceKey, (draft) => {
    const merged = mergeSetupPlanIntoDraft(draft, fresh.plan)
    notes = merged.notes
    return merged.draft
  })
  store.updateWorkspaceSetupChat(workspaceKey, (session) => ({
    chat: session.chat
      ? {
          ...session.chat,
          setupPlanNotes: notes,
          reviewed: { ...session.chat.reviewed, setupPlan: fresh.read.signature }
        }
      : null,
    draftFiles: session.draftFiles
  }))
  return { ok: true, notes }
}

export type WorkspaceRulePlanReview =
  | { ok: true; questions: NonNullable<RulePlan['questions']> }
  | { ok: false; reason: WorkspaceSetupReviewRefusal }

/**
 * The Rules table takes the agent's valid rule plan (6A merge keeps the member's decisions): at the agent's turn end,
 * or on Continue. New suggestions are written for a turn the member started (`acceptSuggestions`); those of a turn Aurox's own
 * prompt started wait in the pane for the member. Refused once Apply has started.
 */
export function reviewWorkspaceRulePlan(
  workspaceKey: string,
  request: RulePlanMergeRequest = {}
): Promise<WorkspaceRulePlanReview> {
  return runSetupChatExclusive(workspaceKey, () => reviewRulePlanUnlocked(workspaceKey, request))
}

async function reviewRulePlanUnlocked(
  workspaceKey: string,
  request: RulePlanMergeRequest
): Promise<WorkspaceRulePlanReview> {
  if (workspaceSetupApplyFrozen(workspaceKey)) {
    return { ok: false, reason: 'applying' }
  }
  const fresh = await freshPlan(workspaceKey, 'rule-plan', request.expected)
  if (!fresh.ok) {
    return fresh
  }
  if (workspaceSetupApplyFrozen(workspaceKey)) {
    return { ok: false, reason: 'applying' }
  }
  if (!stillPinned(workspaceKey, fresh.pin) || (request.settled && !request.settled())) {
    return { ok: false, reason: 'superseded' }
  }
  const store = useAppStore.getState()
  let changedIds: string[] = []
  store.updateWorkspaceSetupDraft(workspaceKey, (draft) => {
    const merged = mergeRulePlan(draft, fresh.plan, {
      acceptSuggestions: request.acceptSuggestions === true
    })
    changedIds = merged.changedIds
    return merged.draft
  })
  store.setWorkspaceSetupChatLive(workspaceKey, (live) => ({
    ...live,
    ruleHighlights: changedIds.length > 0 ? { ids: changedIds, at: Date.now() } : null
  }))
  store.updateWorkspaceSetupChat(workspaceKey, (session) => ({
    chat: session.chat
      ? { ...session.chat, reviewed: { ...session.chat.reviewed, rulePlan: fresh.read.signature } }
      : null,
    draftFiles: session.draftFiles
  }))
  return { ok: true, questions: fresh.plan.questions ?? [] }
}

/** The member takes a suggestion the merge kept back (a `kept-*` note): it becomes the member's own edit. */
export function acceptWorkspaceSetupPlanNote(workspaceKey: string, index: number): boolean {
  const note = selectWorkspaceSetupSession(workspaceKey)?.chat?.setupPlanNotes[index]
  if (note?.reason !== 'kept-setting' && note?.reason !== 'kept-team-docs') {
    return false
  }
  const store = useAppStore.getState()
  store.editWorkspaceSetupDraft(
    workspaceKey,
    note.reason === 'kept-setting'
      ? { kind: 'repo', path: note.path, patch: note.patch }
      : { kind: 'team-docs', team: note.team, teamSource: note.teamSource }
  )
  store.updateWorkspaceSetupChat(workspaceKey, (session) => ({
    chat: session.chat
      ? {
          ...session.chat,
          setupPlanNotes: session.chat.setupPlanNotes.filter((_, at) => at !== index)
        }
      : null,
    draftFiles: session.draftFiles
  }))
  return true
}

/** Who started the turn being sent: Aurox's own prompt (`after` = the turn-end stamp before it) or the member. */
export function markSetupChatTurnOrigin(
  workspaceKey: string,
  ownTurn: { after: number | null } | null
): void {
  useAppStore.getState().updateWorkspaceSetupChat(workspaceKey, (session) => ({
    chat: session.chat ? { ...session.chat, ownTurn } : null,
    draftFiles: session.draftFiles
  }))
}

/** Whether the plan merged now answers the member (3.5: typed or any chip), so its new suggestions are written. */
export function ruleSuggestionsRequested(workspaceKey: string): boolean {
  const chat = selectWorkspaceSetupSession(workspaceKey)?.chat
  return chat ? ruleSuggestionsAsked(chat) : false
}

/** Aurox's own turn has ended and was merged (held): later turns are the member's again. */
export function settleOwnSetupChatTurn(workspaceKey: string, turnEndedAt: number | null): void {
  const own = selectWorkspaceSetupSession(workspaceKey)?.chat?.ownTurn
  if (own && ownTurnEnded(own, turnEndedAt)) {
    markSetupChatTurnOrigin(workspaceKey, null)
  }
}
