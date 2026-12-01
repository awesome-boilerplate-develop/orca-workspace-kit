// The member's answers to a rule plan's questions (3.5), kept in the setup session (D17) with their send state.
import type {
  WorkspaceSetupRuleAnswers,
  WorkspaceSetupSession
} from '../../../../../../shared/workflow/workspace-setup-session'
import type { SetupChatAnswer } from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import { selectWorkspaceSetupSession } from '../engine/workspace-setup-root'
import { sendWorkspaceSetupChat } from './workspace-setup-chat'
import { patchWorkspaceSetupSession } from './workspace-setup-session-patch'

const inFlight = new Set<string>()

/** Answers can change and be sent while not sent nor sending; `manual` ones can be shown again after a restart. */
export function answersEditable(state: WorkspaceSetupRuleAnswers['state']): boolean {
  return state === 'draft' || state === 'unconfirmed' || state === 'manual'
}

const EMPTY: Omit<WorkspaceSetupRuleAnswers, 'key'> = { choices: {}, others: {}, state: 'draft' }

/**
 * The answers for the rule plan `key` (setup, launch, signature) as they stand: another plan's record does not count,
 * and a `sending` record with no send running in this window (a restart) reads as unconfirmed.
 */
export function ruleAnswersFor(
  session: Pick<WorkspaceSetupSession, 'ruleAnswers'> | null,
  key: string
): WorkspaceSetupRuleAnswers {
  const record = session?.ruleAnswers
  if (!record || record.key !== key) {
    return { key, ...EMPTY }
  }
  return record.state === 'sending' && !inFlight.has(key)
    ? { ...record, state: 'unconfirmed' }
    : record
}

/** Edits the draft; answers that are being sent or were sent stay as they are. */
export function editRuleAnswers(
  workspaceKey: string,
  key: string,
  patch: Partial<Pick<WorkspaceSetupRuleAnswers, 'choices' | 'others'>>
): void {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session) {
    return
  }
  patchWorkspaceSetupSession(workspaceKey, session.setupId, (current) => {
    const answers = ruleAnswersFor(current, key)
    if (!answersEditable(answers.state)) {
      return null
    }
    return { ruleAnswers: { ...answers, ...patch, state: 'draft' } }
  })
}

/**
 * Send answers: claims the draft synchronously (a second press, a remounted step or a return from Finish later finds
 * it `sending`), sends one message, and records the outcome only if the same draft is still the one claimed.
 */
export async function sendRuleAnswers(
  workspaceKey: string,
  key: string,
  answers: SetupChatAnswer[]
): Promise<boolean> {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session || inFlight.has(key)) {
    return false
  }
  const { setupId } = session
  const claimed = patchWorkspaceSetupSession(workspaceKey, setupId, (current) => {
    const draft = ruleAnswersFor(current, key)
    return answersEditable(draft.state) ? { ruleAnswers: { ...draft, state: 'sending' } } : null
  })
  if (!claimed) {
    return false
  }
  inFlight.add(key)
  const result = await sendWorkspaceSetupChat(
    workspaceKey,
    { kind: 'answers', answers },
    { manualFor: { kind: 'answers', key } }
  ).finally(() => inFlight.delete(key))
  patchWorkspaceSetupSession(workspaceKey, setupId, (current) => {
    if (current.ruleAnswers?.key !== key || current.ruleAnswers.state !== 'sending') {
      return null
    }
    const state: WorkspaceSetupRuleAnswers['state'] = result.ok
      ? result.delivery === 'sent'
        ? 'sent'
        : 'unconfirmed'
      : result.refusal.reason === 'manual-delivery'
        ? 'manual'
        : 'draft'
    return { ruleAnswers: { ...current.ruleAnswers, state } }
  })
  return result.ok
}

/** The member pasted the answers into a terminal agent: they count as sent for this plan. */
export function confirmRuleAnswersPasted(workspaceKey: string, key: string): void {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session) {
    return
  }
  patchWorkspaceSetupSession(workspaceKey, session.setupId, (current) =>
    current.ruleAnswers?.key === key
      ? { ruleAnswers: { ...current.ruleAnswers, state: 'sent' } }
      : null
  )
}
