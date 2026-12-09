// One setup chat message on its way (3.2, 3.5, 3.12): its text, the plan check, the native send or the member's paste,
// and which team docs it told the Rules chat about.
import { useAppStore } from '@/store'
import { sendToOwnedAgentSession } from '@/lib/agent-session/owned/owned-agent-session-messaging'
import { ownedAgentSessionSurface } from '@/lib/agent-session/owned/owned-agent-session'
import type { SetupChatDraftKind } from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import { teamDocsSignature } from '../../../../../../shared/workspace-kit/setup-chat-team-docs-lines'
import type { WorkspaceSetupChatRefusal } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import { setupChatMessageText } from './workspace-setup-chat-message-text'
import { rulesPromptTeamDocsFor } from './rules-team-docs-sources'
import {
  markSetupChatTurnOrigin,
  workspaceSetupPlanStillCurrent,
  type WorkspaceSetupReviewExpected
} from './workspace-setup-chat-review'
import {
  changedTeamDocs,
  clearRefusal,
  ownerOf,
  refuse,
  startsOwnTurn,
  type SetupChatContext,
  type WorkspaceSetupChatMessage,
  type WorkspaceSetupChatResult
} from './workspace-setup-chat-context'

/**
 * The team docs signature a message tells the chat about: the rules prompt lists them, a member message or the
 * update folds a change in (`signature` null: none). Null: an update with no change left to send.
 */
export function teamDocsCarried(
  context: SetupChatContext,
  message: WorkspaceSetupChatMessage
): { signature: string | null } | null {
  if (message.kind === 'organize-rules') {
    return {
      signature: teamDocsSignature(
        rulesPromptTeamDocsFor(context.workspaceKey, context.session.draft, context.root)
      )
    }
  }
  if (message.kind !== 'member' && message.kind !== 'team-docs-update') {
    return { signature: null }
  }
  const changed = changedTeamDocs(context)
  return changed || message.kind === 'member' ? { signature: changed?.signature ?? null } : null
}

export function recordTeamDocsSent(workspaceKey: string, signature: string | null): void {
  if (signature === null) {
    return
  }
  useAppStore.getState().updateWorkspaceSetupChat(workspaceKey, (session) => ({
    chat: session.chat ? { ...session.chat, teamDocsSent: signature } : null,
    draftFiles: session.draftFiles
  }))
}

export async function deliverSetupChat(
  workspaceKey: string,
  context: SetupChatContext,
  message: WorkspaceSetupChatMessage,
  options: {
    manualFor?: WorkspaceSetupChatRefusal['manualFor']
    expectedPlan?: { kind: SetupChatDraftKind } & WorkspaceSetupReviewExpected
  }
): Promise<WorkspaceSetupChatResult> {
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
    if (message.kind === 'organize-rules' || message.kind === 'start-skills') {
      const started =
        message.kind === 'organize-rules' ? { rulesStarted: true } : { skillsStarted: true }
      useAppStore.getState().updateWorkspaceSetupChat(workspaceKey, (session) => ({
        chat: session.chat ? { ...session.chat, ...started } : null,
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
  const priorOrigin = context.session.chat?.ownTurn ?? null
  markSetupChatTurnOrigin(workspaceKey, startsOwnTurn(message, owner))
  // Native chat only: the structured send keeps the host's guards (approval menus, sendable status).
  const sent = await sendToOwnedAgentSession(owner, text)
  if (sent.status !== 'sent' && sent.status !== 'unconfirmed') {
    markSetupChatTurnOrigin(workspaceKey, priorOrigin)
    return refuse(workspaceKey, { action: 'send', reason: 'send-refused', message: sent.status })
  }
  markRulesStarted()
  clearRefusal(workspaceKey)
  return { ok: true, delivery: sent.status === 'sent' ? 'sent' : 'unconfirmed' }
}
