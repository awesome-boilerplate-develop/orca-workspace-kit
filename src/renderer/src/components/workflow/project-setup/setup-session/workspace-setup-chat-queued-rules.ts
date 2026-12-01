// Rules for the setup chat in the member's words: typed on the Rules step, or queued from the settings page (3.11).
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupChatRefusal } from '@/store/slices/ui/ui-slice-workspace-setup-contract'
import { selectWorkspaceSetupSession } from '../engine/workspace-setup-root'
import { useAppStore } from '@/store'
import { readOwnedAgentSessionStatus } from '@/lib/agent-session/owned/owned-agent-session-messaging'
import { isSuggestRulesRequest } from '../../../../../../shared/workspace-kit/setup-chat-member-copy'
import { requestRuleSuggestions } from './workspace-setup-chat-review'
import {
  contextFor,
  hasLiveSession,
  ownerOf,
  type WorkspaceSetupChatResult
} from './workspace-setup-chat-context'
import { sendWorkspaceSetupChat } from './workspace-setup-chat'
import { patchWorkspaceSetupSession } from './workspace-setup-session-patch'

/**
 * Into a session already sorting rules as new rules; otherwise with the rules prompt (which starts the session when
 * none runs). `batchId` marks a repeated queued batch so the agent does not add it twice.
 */
export function sendMemberRules(
  workspaceKey: string,
  rules: string[],
  options: { batchId?: string; manualFor?: WorkspaceSetupChatRefusal['manualFor'] } = {}
): Promise<WorkspaceSetupChatResult> {
  const context = contextFor(workspaceKey)
  const running = context !== null && hasLiveSession(workspaceKey, context.root)
  const manual = options.manualFor ? { manualFor: options.manualFor } : {}
  // Suggest rules (the chip here, or queued from the settings page): only the turn it starts writes suggestions.
  const asksSuggestions = rules.some(isSuggestRulesRequest)
  if (asksSuggestions && context) {
    requestRuleSuggestions(workspaceKey, {
      launchId: context.session.chat?.launchId ?? null,
      turnEndedAt: readOwnedAgentSessionStatus(
        useAppStore.getState(),
        ownerOf(workspaceKey, context.root)
      ).turnEndedAt
    })
  }
  const sent = sendRulesMessage(workspaceKey, context, running, rules, options, manual)
  return asksSuggestions
    ? sent.then((result) => {
        if (!result.ok && result.refusal.reason !== 'manual-delivery') {
          requestRuleSuggestions(workspaceKey, null)
        }
        return result
      })
    : sent
}

function sendRulesMessage(
  workspaceKey: string,
  context: ReturnType<typeof contextFor>,
  running: boolean,
  rules: string[],
  options: { batchId?: string },
  manual: { manualFor?: WorkspaceSetupChatRefusal['manualFor'] }
): Promise<WorkspaceSetupChatResult> {
  if (!running || !context?.session.chat?.rulesStarted) {
    return sendWorkspaceSetupChat(
      workspaceKey,
      { kind: 'organize-rules', chatRules: rules },
      manual
    )
  }
  // A repeated queued batch needs Orca's dedupe line; the member's own words go as they are (Prompt language).
  return options.batchId
    ? sendWorkspaceSetupChat(
        workspaceKey,
        { kind: 'answers', answers: [], newRules: rules, batchId: options.batchId },
        manual
      )
    : sendWorkspaceSetupChat(workspaceKey, { kind: 'member', text: rules.join('\n') }, manual)
}

/** Accepted only when the native chat's host confirmed it: a sent message, or a start the agent answered. */
function acknowledged(result: WorkspaceSetupChatResult): boolean {
  return result.ok && (result.delivery === 'sent' || result.state === 'started')
}

/** The queued batch: its setup and its exact messages. */
export function queuedRulesBatchKey(
  session: Pick<WorkspaceSetupSession, 'setupId' | 'pendingChatMessages'> | null
): string | null {
  const queue = session?.pendingChatMessages ?? []
  return session && queue.length > 0 ? `${session.setupId}\n${queue.join('\n')}` : null
}

/** The send record of the queue as it is now; a record for another batch does not count. */
export function queuedRulesSend(
  session: Pick<WorkspaceSetupSession, 'setupId' | 'pendingChatMessages' | 'pendingChatSend'>
): WorkspaceSetupSession['pendingChatSend'] {
  const record = session.pendingChatSend ?? null
  return record && record.batchKey === queuedRulesBatchKey(session) ? record : null
}

function withoutBatch(queue: readonly string[], batch: readonly string[]): string[] {
  const rest = [...queue]
  for (const message of batch) {
    const at = rest.indexOf(message)
    if (at !== -1) {
      rest.splice(at, 1)
    }
  }
  return rest
}

const inFlight = new Map<string, Promise<WorkspaceSetupChatResult | null>>()

/**
 * Sends the queued batch. One send per workspace at a time (a remounted step or a second click joins it). The claim
 * is written to the session before sending, so after a restart an attempt with no known outcome is never repeated
 * on its own: `explicit` (Send queued rules) is required for any batch that already has a record. The batch leaves
 * the queue only on an acknowledged native send for the same setup; otherwise its record says why it stays.
 */
export function sendQueuedSetupChatRules(
  workspaceKey: string,
  options: { explicit: boolean }
): Promise<WorkspaceSetupChatResult | null> {
  const running = inFlight.get(workspaceKey)
  if (running) {
    return running
  }
  const session = selectWorkspaceSetupSession(workspaceKey)
  const batchKey = queuedRulesBatchKey(session)
  if (!session || !batchKey) {
    return Promise.resolve(null)
  }
  const prior = queuedRulesSend(session)
  if (prior && !options.explicit) {
    return Promise.resolve(null)
  }
  const batch = [...(session.pendingChatMessages ?? [])]
  const batchId = prior?.batchId ?? createNonSecureContextUuid().slice(0, 8)
  const { setupId } = session
  const claimed = patchWorkspaceSetupSession(workspaceKey, setupId, () => ({
    pendingChatSend: { batchKey, batchId, state: 'sending' }
  }))
  if (!claimed) {
    return Promise.resolve(null)
  }
  const send = (async (): Promise<WorkspaceSetupChatResult> => {
    const result = await sendMemberRules(workspaceKey, batch, {
      ...(prior ? { batchId } : {}),
      manualFor: { kind: 'queue', batchKey }
    })
    patchWorkspaceSetupSession(workspaceKey, setupId, (current) => {
      if (current.pendingChatSend?.batchKey !== batchKey) {
        return null
      }
      if (acknowledged(result)) {
        return {
          pendingChatMessages: withoutBatch(current.pendingChatMessages ?? [], batch),
          pendingChatSend: null
        }
      }
      const state =
        !result.ok && result.refusal.reason === 'manual-delivery'
          ? 'manual'
          : result.ok
            ? 'unconfirmed'
            : 'failed'
      return { pendingChatSend: { batchKey, batchId, state } }
    })
    return result
  })().finally(() => inFlight.delete(workspaceKey))
  inFlight.set(workspaceKey, send)
  return send
}

/** The member pasted the queued rules into a terminal agent (or saw them arrive): the batch leaves the queue. */
export function confirmQueuedRulesDelivered(workspaceKey: string, batchKey: string): void {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session || queuedRulesBatchKey(session) !== batchKey) {
    return
  }
  const batch = [...(session.pendingChatMessages ?? [])]
  patchWorkspaceSetupSession(workspaceKey, session.setupId, (current) => ({
    pendingChatMessages: withoutBatch(current.pendingChatMessages ?? [], batch),
    pendingChatSend: null
  }))
}

/**
 * Dismiss on a refused send: a batch that certainly did not arrive may go out on its own again. An unconfirmed or
 * claimed one keeps its record (only Send queued rules repeats it).
 */
export function resetQueuedRulesAfterDismiss(workspaceKey: string): void {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session || queuedRulesSend(session)?.state !== 'failed') {
    return
  }
  patchWorkspaceSetupSession(workspaceKey, session.setupId, () => ({ pendingChatSend: null }))
}

/** Whether a send of this workspace's queue is running in this window (a stored `sending` without one is stale). */
export function queuedRulesSendInFlight(workspaceKey: string): boolean {
  return inFlight.has(workspaceKey)
}
