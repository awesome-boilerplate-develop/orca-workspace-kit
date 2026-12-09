// The member's answers to a plan's questions (3.2 setup plan, 3.5 rule plan), kept in the setup session (D17) with
// their send state.
import type {
  WorkspaceSetupChatAnswers,
  WorkspaceSetupSession
} from '../../../../../../shared/workflow/workspace-setup-session'
import type { SetupChatDraftKind } from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import { selectWorkspaceSetupSession } from '../engine/workspace-setup-root'
import { sendWorkspaceSetupChat, type WorkspaceSetupChatMessage } from './workspace-setup-chat'
import type { WorkspaceSetupReviewExpected } from './workspace-setup-chat-review'
import { patchWorkspaceSetupSession } from './workspace-setup-session-patch'

/**
 * Where a plan's answers live in the session: one record per plan kind, for its current revision. The setup plan's
 * answers go out in batches: each question is delivered once and the rest stay open; the rule plan's go out together.
 */
export type SetupAnswersField = 'ruleAnswers' | 'setupAnswers' | 'skillAnswers'

const inFlight = new Set<string>()

function batched(field: SetupAnswersField): boolean {
  return field === 'setupAnswers'
}

function answersPatch(
  field: SetupAnswersField,
  answers: WorkspaceSetupChatAnswers
): Partial<WorkspaceSetupSession> {
  if (field === 'skillAnswers') {
    return { skillAnswers: answers }
  }
  return field === 'ruleAnswers' ? { ruleAnswers: answers } : { setupAnswers: answers }
}

/** Answers can change and be sent while not sent nor sending; `manual` ones can be shown again after a restart. */
export function answersEditable(state: WorkspaceSetupChatAnswers['state']): boolean {
  return state === 'draft' || state === 'unconfirmed' || state === 'manual'
}

/** Batched answers: anything not delivered can change and go out while no batch is being sent. */
function canSend(field: SetupAnswersField, record: WorkspaceSetupChatAnswers): boolean {
  return batched(field) ? record.state !== 'sending' : answersEditable(record.state)
}

const EMPTY: Omit<WorkspaceSetupChatAnswers, 'key'> = { choices: {}, others: {}, state: 'draft' }

/**
 * The answers for the plan `key` as they stand: another plan's record does not count, and a `sending` record with no
 * send running in this window (a restart) reads as unconfirmed.
 */
export function setupAnswersFor(
  record: WorkspaceSetupChatAnswers | null | undefined,
  key: string
): WorkspaceSetupChatAnswers {
  if (!record || record.key !== key) {
    return { key, ...EMPTY }
  }
  return record.state === 'sending' && !inFlight.has(key)
    ? { ...record, state: 'unconfirmed' }
    : record
}

/** Edits the draft; answers that are being sent or were sent stay as they are. */
export function editSetupAnswers(
  workspaceKey: string,
  field: SetupAnswersField,
  key: string,
  patch: Partial<Pick<WorkspaceSetupChatAnswers, 'choices' | 'others'>>
): void {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session) {
    return
  }
  patchWorkspaceSetupSession(workspaceKey, session.setupId, (current) => {
    const answers = setupAnswersFor(current[field], key)
    if (!canSend(field, answers)) {
      return null
    }
    // A batch's own outcome (unconfirmed, waiting to be pasted) stays until it is settled.
    const state = batched(field) && answers.state !== 'sent' ? answers.state : 'draft'
    return answersPatch(field, { ...answers, ...patch, state })
  })
}

export type SetupAnswersSend = 'sent' | 'unconfirmed' | 'manual' | 'plan-changed' | 'failed'

/**
 * Send answers: claims the draft synchronously (a second press, a remounted step or a return from Finish later finds
 * it `sending`), sends one message for exactly the plan revision the questions came from, and records the outcome
 * only if the same draft is still the one claimed. `batch`: the setup plan's question ids in this message.
 */
export async function sendSetupAnswers(
  workspaceKey: string,
  field: SetupAnswersField,
  key: string,
  message: WorkspaceSetupChatMessage,
  plan: { kind: SetupChatDraftKind; expected: WorkspaceSetupReviewExpected; batch?: string[] }
): Promise<SetupAnswersSend> {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session || inFlight.has(key)) {
    return 'failed'
  }
  const { setupId } = session
  const claimed = patchWorkspaceSetupSession(workspaceKey, setupId, (current) => {
    const draft = setupAnswersFor(current[field], key)
    return canSend(field, draft)
      ? answersPatch(field, {
          ...draft,
          state: 'sending',
          ...(plan.batch ? { batch: plan.batch } : {})
        })
      : null
  })
  if (!claimed) {
    return 'failed'
  }
  inFlight.add(key)
  const result = await sendWorkspaceSetupChat(workspaceKey, message, {
    manualFor: { kind: 'answers', key },
    expectedPlan: { kind: plan.kind, ...plan.expected }
  }).finally(() => inFlight.delete(key))
  const outcome: SetupAnswersSend = result.ok
    ? result.delivery === 'sent'
      ? 'sent'
      : 'unconfirmed'
    : result.refusal.reason === 'manual-delivery'
      ? 'manual'
      : result.refusal.reason === 'plan-changed'
        ? 'plan-changed'
        : 'failed'
  patchWorkspaceSetupSession(workspaceKey, setupId, (current) => {
    const record = current[field]
    if (record?.key !== key || record.state !== 'sending') {
      return null
    }
    if (outcome === 'sent') {
      return answersPatch(field, delivered({ ...record, state: 'sent' }))
    }
    const state = outcome === 'manual' || outcome === 'unconfirmed' ? outcome : 'draft'
    return answersPatch(field, { ...record, state })
  })
  return outcome
}

/** The batch went out: its questions are answered for this plan revision. */
function delivered(record: WorkspaceSetupChatAnswers): WorkspaceSetupChatAnswers {
  return record.batch
    ? { ...record, delivered: [...new Set([...(record.delivered ?? []), ...record.batch])] }
    : record
}

/** The member pasted the answers into a terminal agent: they count as sent for that plan. */
export function confirmSetupAnswersPasted(workspaceKey: string, key: string): void {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session) {
    return
  }
  patchWorkspaceSetupSession(workspaceKey, session.setupId, (current) => {
    const field = (['ruleAnswers', 'setupAnswers', 'skillAnswers'] as const).find(
      (name) => current[name]?.key === key
    )
    const record = field ? current[field] : null
    return field && record ? answersPatch(field, delivered({ ...record, state: 'sent' })) : null
  })
}
