import type { PersistedState } from '../../../../shared/orca-profiles/persisted-state-types'
import { getRepoIdFromWorktreeId } from '../../../../shared/worktree/id'

/** Drops removed repos' workspace tabs, workflow menu choices and setup drafts (keyed by the workspace's repo id);
 *  true when something was dropped. */
export function pruneWorkflowUiForRepos(
  ui: PersistedState['ui'],
  removedRepoIds: ReadonlySet<string>
): boolean {
  let pruned = false
  for (const record of [ui.workflowMenuByWorkspace, ui.workspaceSetupByWorkspace]) {
    for (const workspaceKey of Object.keys(record ?? {})) {
      if (removedRepoIds.has(workspaceKey)) {
        delete record?.[workspaceKey]
        pruned = true
      }
    }
  }
  const tabs = ui.workflowWorkspaceRepoIds
  if (tabs?.some((repoId) => removedRepoIds.has(repoId))) {
    ui.workflowWorkspaceRepoIds = tabs.filter((repoId) => !removedRepoIds.has(repoId))
    pruned = true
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
  pruneWorkflowUiForRepos(ui, orphanRepoIds)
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
