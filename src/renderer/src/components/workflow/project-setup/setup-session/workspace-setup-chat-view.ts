// What the Start and Rules steps (6D) read about the setup chat: session phase, draft reads, refusal, merge notes.
import { useMemo } from 'react'
import { useAppStore } from '@/store'
import { useOwnedAgentSessionStatus } from '@/lib/agent-session/owned/owned-agent-session-messaging'
import type { SetupPlanMergeNote } from '../../../../../../shared/workflow/workspace-setup-chat-plan'
import type { SetupChatDraftRead } from '../../../../../../shared/workflow/workspace-setup-chat-drafts'
import type {
  WorkspaceSetupChat,
  WorkspaceSetupSession
} from '../../../../../../shared/workflow/workspace-setup-session'
import type {
  WorkspaceSetupChatLive,
  WorkspaceSetupChatRefusal
} from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import { EMPTY_CHAT_LIVE } from '@/store/slices/ui/ui-slice-workspace-setup-chat-live'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import type { TabOwner } from '../../../../../../shared/workspace-layout/tab-groups/tab-owner'

export type WorkspaceSetupChatView = {
  chat: WorkspaceSetupChat | null
  phase: ReturnType<typeof useOwnedAgentSessionStatus>['phase']
  turnEndedAt: number | null
  drafts: WorkspaceSetupChatLive['drafts']
  refusal: WorkspaceSetupChatRefusal | null
  notes: SetupPlanMergeNote[]
  /** A valid setup plan the member has not reviewed yet: Plan ready · Review plan →. */
  setupPlanReady: boolean
  rulePlanReady: boolean
  skillPlanReady: boolean
  /** Rows the last merged rule plan added or moved. */
  ruleHighlights: WorkspaceSetupChatLive['ruleHighlights'] | null
  skillHighlights: WorkspaceSetupChatLive['skillHighlights'] | null
  repoHighlights: WorkspaceSetupChatLive['repoHighlights'] | null
}

/** A valid plan read for this launch whose content the member has not reviewed. */
function unreviewed(
  read: SetupChatDraftRead<unknown> | undefined,
  chat: WorkspaceSetupChat,
  reviewed: string | null
): boolean {
  return (
    read?.status === 'valid' && read.pin.launchId === chat.launchId && read.signature !== reviewed
  )
}

/**
 * The chat's refusal: the last action's, else a failed start the host reported later (not signed in), so the step
 * can say why and offer Start again after the member signs in.
 */
function chatRefusal(
  live: WorkspaceSetupChatLive,
  status: { phase: string; failureReason?: string | null }
): WorkspaceSetupChatRefusal | null {
  if (live.refusal || status.phase !== 'failed') {
    return live.refusal
  }
  return status.failureReason === 'notSignedIn'
    ? { action: 'start', reason: 'not-signed-in' }
    : {
        action: 'start',
        reason: 'launch-failed',
        ...(status.failureReason ? { message: status.failureReason } : {})
      }
}

/** Everything 6D's Start and Rules steps show about the chat. */
export function useWorkspaceSetupChat(
  workspaceKey: string,
  root: Pick<WorkspaceSetupRoot, 'executionHostId'>,
  session: Pick<WorkspaceSetupSession, 'chat'>
): WorkspaceSetupChatView {
  const executionHostId = root.executionHostId
  const owner = useMemo<TabOwner>(
    () => ({
      kind: 'workflow-setup',
      workspaceKey,
      ...(executionHostId ? { executionHostId } : {})
    }),
    [executionHostId, workspaceKey]
  )
  const status = useOwnedAgentSessionStatus(owner)
  const live = useAppStore(
    (state) => state.workspaceSetupChatLiveByWorkspace[workspaceKey] ?? EMPTY_CHAT_LIVE
  )
  const chat = session.chat
  return {
    chat,
    phase: status.phase,
    turnEndedAt: status.turnEndedAt,
    drafts: live.drafts,
    refusal: chatRefusal(live, status),
    notes: chat?.setupPlanNotes ?? [],
    setupPlanReady:
      chat !== null && unreviewed(live.drafts['setup-plan'], chat, chat.reviewed.setupPlan),
    rulePlanReady:
      chat !== null && unreviewed(live.drafts['rule-plan'], chat, chat.reviewed.rulePlan),
    skillPlanReady:
      chat !== null && unreviewed(live.drafts['skill-plan'], chat, chat.reviewed.skillPlan ?? null),
    ruleHighlights: live.ruleHighlights ?? null,
    skillHighlights: live.skillHighlights ?? null,
    repoHighlights: live.repoHighlights ?? null
  }
}
