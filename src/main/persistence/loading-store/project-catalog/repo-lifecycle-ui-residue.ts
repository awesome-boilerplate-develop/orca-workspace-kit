import type { PersistedState } from '../../../../shared/orca-profiles/persisted-state-types'
import { getRepoIdFromWorktreeId } from '../../../../shared/worktree/id'

/** Drops removed repos' workflow menu choices; true when something was dropped. Workspace keys are repo ids
 *  until workspace tabs (Phase 1 step 2) map child repos to their workspace. */
export function pruneWorkflowMenuForRepos(
  ui: PersistedState['ui'],
  removedRepoIds: ReadonlySet<string>
): boolean {
  let pruned = false
  for (const workspaceKey of Object.keys(ui.workflowMenuByWorkspace ?? {})) {
    if (removedRepoIds.has(workspaceKey)) {
      delete ui.workflowMenuByWorkspace?.[workspaceKey]
      pruned = true
    }
  }
  return pruned
}

export function pruneDeregisteredRepoUiResidue(
  ui: PersistedState['ui'],
  orphanRepoIds: ReadonlySet<string>
): void {
  const isOrphanWorktree = (worktreeId: string): boolean =>
    orphanRepoIds.has(getRepoIdFromWorktreeId(worktreeId))
  if (ui.lastActiveRepoId && orphanRepoIds.has(ui.lastActiveRepoId)) {
    ui.lastActiveRepoId = null
  }
  if (ui.lastActiveWorktreeId && isOrphanWorktree(ui.lastActiveWorktreeId)) {
    ui.lastActiveWorktreeId = null
  }
  ui.filterRepoIds = ui.filterRepoIds?.filter((repoId) => !orphanRepoIds.has(repoId)) ?? []
  pruneWorkflowMenuForRepos(ui, orphanRepoIds)
  for (const record of [
    ui.explorerDisplayRootByWorktree,
    ui.showDotfilesByWorktree,
    ui.gitGraphFiltersByWorktree,
    ui.notificationsMutedByWorktree
  ]) {
    for (const worktreeId of Object.keys(record ?? {})) {
      if (isOrphanWorktree(worktreeId)) {
        delete record?.[worktreeId]
      }
    }
  }
}
