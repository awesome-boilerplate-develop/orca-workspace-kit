import { useAppStore } from '@/store'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { activateAndRevealWorktreeWithOutcome } from '@/lib/workspace/activation/worktree-activation'
import { getWorktreeVisitTimestamp } from '@/lib/workspace/activation/worktree-visit-recency'
import type { Worktree } from '../../../../../shared/worktree/types'
import {
  selectWorkflowWorkspaceRoot,
  workspaceMemberRepos
} from '../menu/active-workflow-workspace'
import {
  findWorkspaceTabRepo,
  selectActiveWorkspaceTabRepoId,
  selectLoadedWorkspaceTabRepoIds
} from './workspace-tab-membership'
import { isRepoFolderMissing, refreshRepoPathStatus } from './workspace-tab-path-status'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID
} from '../../../../../shared/execution-host/execution-host'
import type { WorkflowMenuItemId } from '../menu/workflow-menu-catalog'
import { seedWhenWorkflowSurfaceMissing, selectWorkflowItem } from '../tab/workflow-tab-open'

/** Most recently visited worktree across the workspace's own repos; null when none was visited. */
function lastVisitedWorktree(worktrees: readonly Worktree[]): Worktree | null {
  const visits = useAppStore.getState().lastVisitedAtByWorktreeId
  let best: Worktree | null = null
  let bestAt = -1
  for (const worktree of worktrees) {
    const at = getWorktreeVisitTimestamp(visits, worktree) ?? -1
    if (at > bestAt) {
      best = worktree
      bestAt = at
    }
  }
  return best
}

let latestIntent = 0

/** Where the user is now; the check turns false once they navigate anywhere else. */
export function captureWorkspaceNavigation(): () => boolean {
  const { activeWorktreeId, activeWorkspaceExecutionHostId } = useAppStore.getState()
  return () => {
    const now = useAppStore.getState()
    return (
      now.activeWorktreeId === activeWorktreeId &&
      now.activeWorkspaceExecutionHostId === activeWorkspaceExecutionHostId
    )
  }
}

/**
 * Switch to a workspace tab (spec 4): its last-visited worktree, else its root. Orca restores tabs and layout.
 * `workflowItem` opens that workflow screen with it; a checkout with no tabs then shows only it (no Terminal 1), or
 * Orca's ordinary first tab if the screen could not open. `isCurrent`: the caller's own intent, from before its
 * earlier awaits. Resolves whether the workspace was activated.
 */
export async function activateWorkspaceTab(
  repoId: string,
  options: { workflowItem?: WorkflowMenuItemId; isCurrent?: () => boolean } = {}
): Promise<boolean> {
  // A later tab click, any other navigation (Search, history, CLI) or closing this tab meanwhile wins: a slow
  // probe or listing must not pull the user back.
  const intent = ++latestIntent
  let state = useAppStore.getState()
  const startedAt = {
    worktreeId: state.activeWorktreeId,
    hostId: state.activeWorkspaceExecutionHostId
  }
  const stillWanted = (): boolean => {
    const now = useAppStore.getState()
    return (
      intent === latestIntent &&
      (options.isCurrent?.() ?? true) &&
      now.activeWorktreeId === startedAt.worktreeId &&
      now.activeWorkspaceExecutionHostId === startedAt.hostId &&
      (now.workflowWorkspaceRepoIds ?? []).includes(repoId)
    )
  }
  const repo = findWorkspaceTabRepo(state.repos, repoId)
  if (!repo) {
    return false
  }
  // A local stat is instant, so opening a tab checks its folder now; remote hosts use the last answer.
  if (getRepoExecutionHostId(repo) === LOCAL_EXECUTION_HOST_ID) {
    await refreshRepoPathStatus(repo)
    if (!stillWanted()) {
      return false
    }
    state = useAppStore.getState()
  }
  if (isRepoFolderMissing(state, repo)) {
    state.setActiveWorktree(null)
    state.setMissingWorkspaceTabRepoId(repoId)
    return false
  }
  const root = selectWorkflowWorkspaceRoot(state, repoId)
  if (!root) {
    return false
  }
  if (!(selectWorktreesByRepo(state)[repoId]?.length ?? 0)) {
    await state.fetchWorktrees(repoId, { executionHostId: root.executionHostId })
    if (!stillWanted()) {
      return false
    }
    state = useAppStore.getState()
  }
  const worktrees = workspaceMemberRepos(state, repoId, root.executionHostId).flatMap((member) =>
    (selectWorktreesByRepo(state)[member.id] ?? []).filter(
      (worktree) => !worktree.hostId || worktree.hostId === root.executionHostId
    )
  )
  const visited = lastVisitedWorktree(worktrees)
  const activation = {
    executionHostId: root.executionHostId,
    ...(options.workflowItem ? { providesInitialSurface: true } : {})
  }
  if (!stillWanted()) {
    return false
  }
  let target = visited?.id ?? root.rootWorktreeId
  let outcome = activateAndRevealWorktreeWithOutcome(target, activation)
  // A removed or unlisted worktree falls back to the root, without an error (spec 4).
  if ('refused' in outcome && target !== root.rootWorktreeId) {
    target = root.rootWorktreeId
    outcome = activateAndRevealWorktreeWithOutcome(target, activation)
  }
  if ('refused' in outcome) {
    return false
  }
  if (
    options.workflowItem &&
    !(await selectWorkflowItem(repoId, options.workflowItem, root.executionHostId))
  ) {
    seedWhenWorkflowSurfaceMissing(target, root.executionHostId)
  }
  return true
}

/** The loaded neighbour to open after closing `repoId`: the tab to its right, else to its left. */
export function neighbourWorkspaceTab(repoId: string): string | null {
  const state = useAppStore.getState()
  const all = state.workflowWorkspaceRepoIds ?? []
  const loaded = new Set(selectLoadedWorkspaceTabRepoIds(state))
  const index = all.indexOf(repoId)
  if (index === -1) {
    return null
  }
  const right = all.slice(index + 1).find((id) => loaded.has(id))
  const left = all
    .slice(0, index)
    .toReversed()
    .find((id) => loaded.has(id))
  return right ?? left ?? null
}

export function cycleWorkspaceTab(direction: 1 | -1): boolean {
  const state = useAppStore.getState()
  const tabs = selectLoadedWorkspaceTabRepoIds(state)
  if (tabs.length < 2) {
    return false
  }
  const current = selectActiveWorkspaceTabRepoId(state)
  const index = current ? tabs.indexOf(current) : -1
  const next =
    index === -1
      ? tabs[direction === 1 ? 0 : tabs.length - 1]
      : tabs[(index + direction + tabs.length) % tabs.length]
  if (next && next !== current) {
    void activateWorkspaceTab(next)
  }
  return true
}
