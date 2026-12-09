// The Skills & subagents list takes the agent's valid skill plan (3.6b, 3.12): at the agent's turn end, or on Continue.
import { useAppStore } from '@/store'
import type { SkillPlan } from '../../../../../../shared/workspace-kit/skill-plan-schema'
import { refreshSkillsDraft } from '../../../../../../shared/workflow/workspace-setup-chat-skill-plan'
import { workspaceSetupApplyFrozen } from '../engine/workspace-setup-apply-state'
import { readSkillsScan } from '../skills/workspace-setup-skills-scan'
import { runSetupChatExclusive } from './workspace-setup-chat-lock'
import {
  freshPlan,
  stillPinned,
  type WorkspaceSetupReviewExpected,
  type WorkspaceSetupReviewRefusal
} from './workspace-setup-chat-review'

export type WorkspaceSkillPlanReview =
  | { ok: true; questions: NonNullable<SkillPlan['questions']> }
  | { ok: false; reason: WorkspaceSetupReviewRefusal | 'no-scan' }

/**
 * Merges the latest valid skill plan with the scan into the draft (the member's own choices stay). The rows the plan
 * moved are kept for the ✦ they show. Refused once Apply has started, and without a scan to place the plan on.
 */
export function reviewWorkspaceSkillPlan(
  workspaceKey: string,
  request: { expected?: WorkspaceSetupReviewExpected; settled?: () => boolean } = {}
): Promise<WorkspaceSkillPlanReview> {
  return runSetupChatExclusive(workspaceKey, async (): Promise<WorkspaceSkillPlanReview> => {
    if (workspaceSetupApplyFrozen(workspaceKey)) {
      return { ok: false, reason: 'applying' }
    }
    const scan = readSkillsScan(workspaceKey)
    if (!scan) {
      return { ok: false, reason: 'no-scan' }
    }
    const fresh = await freshPlan(workspaceKey, 'skill-plan', request.expected)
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
    let changedKeys: string[] = []
    store.updateWorkspaceSetupDraft(workspaceKey, (draft) => {
      const merged = refreshSkillsDraft(draft, scan, fresh.plan)
      changedKeys = merged.changedKeys
      return { ...draft, skills: merged.skills }
    })
    store.setWorkspaceSetupChatLive(workspaceKey, (live) => ({
      ...live,
      skillHighlights: changedKeys.length > 0 ? { ids: changedKeys, at: Date.now() } : null
    }))
    store.updateWorkspaceSetupChat(workspaceKey, (session) => ({
      chat: session.chat
        ? {
            ...session.chat,
            reviewed: { ...session.chat.reviewed, skillPlan: fresh.read.signature }
          }
        : null,
      draftFiles: session.draftFiles
    }))
    return { ok: true, questions: fresh.plan.questions ?? [] }
  })
}
