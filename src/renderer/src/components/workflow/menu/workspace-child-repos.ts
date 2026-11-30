import { useMemo } from 'react'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { getIntlLocale } from '@/i18n/i18n'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../shared/worktree/types'
import {
  normalizeRuntimePathForComparison,
  relativePathInsideRoot,
  resolveRuntimePath
} from '../../../../../shared/file-access/cross-platform-path'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { getRepoIdFromWorktreeId } from '../../../../../shared/worktree/id'
import { parseWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import {
  selectWorkflowWorkspaceRoot,
  workspaceMemberRepos,
  workspaceTabOwnerForRepo,
  type WorkflowWorkspaceRoot
} from './active-workflow-workspace'

type WorkspaceReposState = Pick<
  AppState,
  | 'repos'
  | 'workflowWorkspaceRepoIds'
  | 'folderWorkspaces'
  | 'activeWorktreeId'
  | 'activeWorkspaceExecutionHostId'
>

export type WorkspaceRepos = {
  root: WorkflowWorkspaceRoot
  /** Registered child repos (D14) on the root's host, A–Z; empty for a single-repo workspace. */
  childRepos: Repo[]
  /**
   * Where agents and new terminals open, and the root's Source Control card (D2): the checkout the user is in when
   * it is the root repo's (main or linked: parallel worktrees stay usable), else the root's main checkout.
   */
  launchWorktreeId: string
}

/** A–Z by repo name in the UI language; made per sort, after the language may have changed. */
export function repoNameCollator(): Intl.Collator {
  return new Intl.Collator(getIntlLocale(), { sensitivity: 'base' })
}

function sortByName(repos: Repo[]): Repo[] {
  const collator = repoNameCollator()
  return repos.sort(
    (left, right) =>
      collator.compare(left.displayName, right.displayName) || left.path.localeCompare(right.path)
  )
}

/** The workspace tab that owns `worktreeId` and its child repos; null outside a workspace tab. */
export function selectWorkspaceReposForWorktree(
  state: WorkspaceReposState,
  worktreeId: string | null,
  executionHostId?: ExecutionHostId | null
): WorkspaceRepos | null {
  if (!worktreeId || parseWorkspaceKey(worktreeId)?.type === 'folder') {
    return null
  }
  const repoId = getRepoIdFromWorktreeId(worktreeId)
  const host =
    executionHostId ??
    (state.activeWorktreeId === worktreeId ? state.activeWorkspaceExecutionHostId : null)
  const owner = workspaceTabOwnerForRepo(state, repoId, host)
  if (!owner) {
    return null
  }
  const root = selectWorkflowWorkspaceRoot(state, owner, host ?? undefined)
  if (!root) {
    return null
  }
  return {
    root,
    childRepos: sortByName(
      workspaceMemberRepos(state, owner, root.executionHostId).filter((repo) => repo.id !== owner)
    ),
    launchWorktreeId: repoId === owner ? worktreeId : root.rootWorktreeId
  }
}

/** `selectWorkspaceReposForWorktree` for a component; recomputes only when the catalog or selection changes. */
export function useWorkspaceRepos(worktreeId: string | null): WorkspaceRepos | null {
  const repos = useAppStore((state) => state.repos)
  const workflowWorkspaceRepoIds = useAppStore((state) => state.workflowWorkspaceRepoIds)
  const folderWorkspaces = useAppStore(selectFolderWorkspaces)
  const activeWorktreeId = useAppStore((state) => state.activeWorktreeId)
  const activeWorkspaceExecutionHostId = useAppStore(
    (state) => state.activeWorkspaceExecutionHostId
  )
  return useMemo(
    () =>
      selectWorkspaceReposForWorktree(
        {
          repos,
          workflowWorkspaceRepoIds,
          folderWorkspaces,
          activeWorktreeId,
          activeWorkspaceExecutionHostId
        },
        worktreeId
      ),
    [
      repos,
      workflowWorkspaceRepoIds,
      folderWorkspaces,
      activeWorktreeId,
      activeWorkspaceExecutionHostId,
      worktreeId
    ]
  )
}

/** Whether `worktreeId` sits in a workspace with registered child repos (D15 multi-repo). */
export function useIsMultiRepoWorkspace(worktreeId: string | null): boolean {
  return (useWorkspaceRepos(worktreeId)?.childRepos.length ?? 0) > 0
}

/**
 * Under a linked root checkout, the child repo's listed checkout at the same relative place (e.g. a worktree the
 * user made there); null under the main checkout, or when nothing is listed there.
 */
export function childCheckoutUnderLinkedRoot(
  workspace: WorkspaceRepos,
  repo: Repo,
  childCheckouts: readonly Worktree[] | undefined,
  launchCheckoutPath: string | null | undefined
): Worktree | null {
  if (workspace.launchWorktreeId === workspace.root.rootWorktreeId || !launchCheckoutPath) {
    return null
  }
  const relative = relativePathInsideRoot(workspace.root.rootPath, repo.path)
  if (relative === null) {
    return null
  }
  const expected = normalizeRuntimePathForComparison(
    resolveRuntimePath(launchCheckoutPath, relative)
  )
  return (
    childCheckouts?.find(
      (checkout) => normalizeRuntimePathForComparison(checkout.path) === expected
    ) ?? null
  )
}
