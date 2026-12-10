// The Repositories step takes the agent's valid setup plan once its turn ends (3.3); Undo and the ✦ highlights follow.
import { useAppStore } from '@/store'
import {
  mergeSetupPlanIntoDraft,
  type SetupPlanMergeNote
} from '../../../../../../shared/workflow/workspace-setup-chat-plan'
import { selectWorkspaceSetupSession } from '../engine/workspace-setup-root'
import { workspaceSetupApplyFrozen } from '../engine/workspace-setup-apply-state'
import { runSetupChatExclusive } from './workspace-setup-chat-lock'
import {
  freshPlan,
  stillPinned,
  type WorkspaceSetupPlanReview
} from './workspace-setup-chat-review'
import { changedRepoPaths, pushRepoUndo, repoSnapshot } from './workspace-setup-repo-undo'

/**
 * Merges the latest valid setup plan into the draft (6A: never over what the member set). `settled` re-checks after
 * the read that the agent is still between the same turns. The prior rows go on the Undo stack when the merge changed any.
 */
export function reviewWorkspaceRepositoriesPlan(
  workspaceKey: string,
  request: { settled?: () => boolean } = {}
): Promise<WorkspaceSetupPlanReview> {
  return runSetupChatExclusive(workspaceKey, async (): Promise<WorkspaceSetupPlanReview> => {
    if (workspaceSetupApplyFrozen(workspaceKey)) {
      return { ok: false, reason: 'applying' }
    }
    const fresh = await freshPlan(workspaceKey, 'setup-plan', undefined)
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
    const before = selectWorkspaceSetupSession(workspaceKey)?.draft
    if (!before) {
      return { ok: false, reason: 'no-session' }
    }
    const merged = mergeSetupPlanIntoDraft(before, fresh.plan)
    const notes: SetupPlanMergeNote[] = merged.notes
    const changed = changedRepoPaths(before.repos, merged.draft.repos)
    if (changed.length > 0) {
      pushRepoUndo(workspaceKey, repoSnapshot(before))
    }
    store.updateWorkspaceSetupDraft(workspaceKey, () => merged.draft)
    store.setWorkspaceSetupChatLive(workspaceKey, (live) => ({
      ...live,
      repoHighlights: changed.length > 0 ? { ids: changed, at: Date.now() } : null
    }))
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
  })
}
