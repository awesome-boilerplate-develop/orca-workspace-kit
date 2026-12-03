import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import {
  collectRemovalUnsavedFiles,
  flushRemovalPendingEdits
} from '@/components/editor/save/flush/removal-unsaved-editor-files'
import { runAfterEditorFramesFlush } from '@/components/editor/save/flush/editor-pending-flush'
import { worktreePurgeClosedFileIds } from '@/store/slices/worktrees/teardown/worktree-purge-closed-files'
import type { WorktreePurgeTarget } from '@/store/slices/worktrees/teardown/worktree-purge-target'
import { confirmUnsavedDiscard } from '@/store/slices/worktrees/teardown/removed-workspace-unsaved-files'
import { repoMatchesHostIdentity } from '@/store/repos/repo-host-identity'
import { workspaceTabOwnerForRepo } from '../menu/active-workflow-workspace'
import { disposeWorkspaceSetupChat } from '../project-setup/setup-session/workspace-setup-session'
import { selectActiveWorkspaceTabRepoId } from './workspace-tab-membership'
import { activateWorkspaceTab, neighbourWorkspaceTab } from './workspace-tab-activation'
import {
  readWorkspaceRemovalPlan,
  scopeKey,
  type WorkspaceRemovalMember,
  type WorkspaceRemovalPlan
} from './workspace-removal-plan'

export type WorkspaceRemovalOutcome =
  | { status: 'removed' }
  /** The workspace, its sessions or its unsaved files changed since the warning; confirm the fresh plan. */
  | { status: 'changed'; plan: WorkspaceRemovalPlan | null }
  /** A setup session did not confirm its stop; nothing left Orca. */
  | { status: 'not-stopped' }
  /** A paired server's workspace: only its tab closed. */
  | { status: 'tab-closed' }
  /** Removal stopped at the first failure; `removed` left Orca, `remaining` (always with the root) stay registered. */
  | {
      status: 'partial'
      removed: WorkspaceRemovalMember[]
      remaining: WorkspaceRemovalMember[]
    }

/** Commits delayed typing and custom editor frames; only after the user confirmed. */
async function flushUnsavedEdits(targets: readonly WorktreePurgeTarget[]): Promise<void> {
  const state = useAppStore.getState()
  const fileIds = worktreePurgeClosedFileIds(state, targets)
  flushRemovalPendingEdits(state, fileIds)
  await new Promise<void>((resolve) => runAfterEditorFramesFlush(state, fileIds, () => resolve()))
}

function toastRemoveFailed(description: string | undefined): void {
  toast.error(
    translate('workflow.workspaceTabs.removeFailed', 'The workspace was not removed from Aurox'),
    { description }
  )
}

function memberNames(members: readonly WorkspaceRemovalMember[]): string {
  return members.map((member) => member.displayName || member.path).join(', ')
}

/** Why a confirmed row may no longer be removed under the old decision, or null while it still may. */
function memberChanged(
  confirmed: WorkspaceRemovalPlan,
  member: WorkspaceRemovalMember
): 'moved' | 'tabbed' | null {
  const state = useAppStore.getState()
  const row = state.repos.find((repo) => repoMatchesHostIdentity(repo, member.id, confirmed.hostId))
  if (row && row.path !== member.path) {
    return 'moved'
  }
  const isChild = member.id !== confirmed.repoId
  if (
    isChild &&
    ((state.workflowWorkspaceRepoIds ?? []).includes(member.id) ||
      workspaceTabOwnerForRepo(state, member.id, confirmed.hostId) !== confirmed.repoId)
  ) {
    return 'tabbed'
  }
  return null
}

/** Closes the tab only: the workspace stays registered and nothing changes on its host. */
function closeWorkspaceTab(repoId: string): void {
  const state = useAppStore.getState()
  const wasActive = selectActiveWorkspaceTabRepoId(state) === repoId
  const neighbour = wasActive ? neighbourWorkspaceTab(repoId) : null
  state.removeWorkflowWorkspaceTab(repoId)
  if (wasActive) {
    if (neighbour) {
      void activateWorkspaceTab(neighbour)
    } else {
      useAppStore.getState().setActiveWorktree(null)
    }
  }
}

/**
 * T4 Remove, deregister only: exactly the confirmed rows on the tab's host leave Orca through Orca's own project
 * removal in deregister-only mode. On this desktop's host, main stops every terminal and chat of each project with
 * confirmation (no VM hooks) and forgets the row only while it still names the confirmed path; nothing on disk, no
 * browser profile and no prepared checkout is deleted. Children go first and the root last; the first failure or
 * changed row stops the removal so the root stays registered. A paired server's workspace only closes its tab.
 */
export async function removeWorkspaceFromOrca(
  confirmed: WorkspaceRemovalPlan
): Promise<WorkspaceRemovalOutcome> {
  const { repoId, hostId } = confirmed
  if (confirmed.pairedServer !== null) {
    closeWorkspaceTab(repoId)
    return { status: 'tab-closed' }
  }
  const fresh = readWorkspaceRemovalPlan(repoId, hostId)
  if (
    !fresh ||
    scopeKey(fresh) !== scopeKey(confirmed) ||
    fresh.runningSessionCount > confirmed.runningSessionCount
  ) {
    return { status: 'changed', plan: fresh }
  }
  await flushUnsavedEdits(confirmed.unsavedTargets)
  const shown = new Set(confirmed.unsavedFileIds)
  if (
    collectRemovalUnsavedFiles(useAppStore.getState, confirmed.unsavedTargets).some(
      (file) => !shown.has(file.id)
    )
  ) {
    return { status: 'changed', plan: readWorkspaceRemovalPlan(repoId, hostId) }
  }
  const confirmedDiscards = confirmUnsavedDiscard(useAppStore.getState, confirmed.unsavedTargets)

  const wasActive = selectActiveWorkspaceTabRepoId(useAppStore.getState()) === repoId
  const neighbour = wasActive ? neighbourWorkspaceTab(repoId) : null

  // Project Setup's hidden agent sessions (6B) are disposed with a confirmed stop: nothing is left to resume.
  for (const member of confirmed.members) {
    const stopped = await disposeWorkspaceSetupChat(member.id, hostId)
    if (!stopped.ok) {
      toastRemoveFailed(stopped.message)
      return { status: 'not-stopped' }
    }
    // On demand: the draft reader's plan parser (and the Markdown parser behind it) is not part of app startup.
    const { forgetWorkspaceSetupDraftReads } =
      await import('../project-setup/setup-session/workspace-setup-draft-reader')
    forgetWorkspaceSetupDraftReads(member.id)
  }

  const removed: WorkspaceRemovalMember[] = []
  for (const [index, member] of confirmed.members.entries()) {
    const remaining = confirmed.members.slice(index)
    const partial = (reason: string | null): WorkspaceRemovalOutcome => {
      toastRemoveFailed(
        [
          reason,
          translate(
            'workflow.workspaceTabs.removePartial',
            'Removed: {{removed}}. Still in Aurox: {{remaining}}. Remove the workspace again to retry.',
            {
              removed: removed.length > 0 ? memberNames(removed) : '—',
              remaining: memberNames(remaining)
            }
          )
        ]
          .filter(Boolean)
          .join('\n')
      )
      if (wasActive) {
        void activateWorkspaceTab(repoId)
      }
      return { status: 'partial', removed, remaining }
    }
    const change = memberChanged(confirmed, member)
    if (change) {
      const name = memberNames([member])
      return partial(
        change === 'moved'
          ? translate(
              'workflow.workspaceTabs.removeMemberMoved',
              '{{name}} moved during removal, so Aurox did not remove it.',
              { name }
            )
          : translate(
              'workflow.workspaceTabs.removeMemberTabbed',
              '{{name}} was opened as its own workspace during removal, so Aurox did not remove it.',
              { name }
            )
      )
    }
    // Orca's removal also drops each repo's workflow tab, menu choice and setup session (omitWorkflowUiForRepos).
    const result = await useAppStore.getState().removeProject(member.id, {
      hostId,
      errorFeedback: 'toast',
      confirmedDiscards,
      deregisterOnly: true,
      expectedPath: member.path
    })
    if (result.status === 'failed') {
      return partial(null)
    }
    removed.push(member)
  }
  // A host twin of the root keeps its catalog row, but the tab the user closed still goes.
  useAppStore.getState().removeWorkflowWorkspaceTab(repoId)
  if (wasActive) {
    if (neighbour) {
      void activateWorkspaceTab(neighbour)
    } else {
      useAppStore.getState().setActiveWorktree(null)
    }
  }
  return { status: 'removed' }
}
