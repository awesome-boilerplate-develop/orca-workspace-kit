import type { AppState } from '@/store/types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import {
  getRuntimePathBasename,
  resolveRuntimePath
} from '../../../../../shared/file-access/cross-platform-path'
import { selectActiveWorkflowWorkspaceKey } from '../menu/active-workflow-workspace'

type TabsState = Pick<AppState, 'repos' | 'workflowWorkspaceRepoIds'>

const NO_TABS: readonly string[] = []

export function selectWorkspaceTabRepoIds(state: TabsState): readonly string[] {
  return state.workflowWorkspaceRepoIds ?? NO_TABS
}

/** The tab's Repo row. Tabs are keyed by repo id; with host twins the first catalog row stands for the tab. */
export function findWorkspaceTabRepo(repos: readonly Repo[], repoId: string): Repo | undefined {
  return repos.find((repo) => repo.id === repoId)
}

/** Tab ids whose repo is loaded, in tab order; a tab for a repo still loading (a paired server) is skipped. */
export function selectLoadedWorkspaceTabRepoIds(state: TabsState): string[] {
  return selectWorkspaceTabRepoIds(state).filter((id) => findWorkspaceTabRepo(state.repos, id))
}

/** The highlighted tab: a missing folder's tab while its screen shows, else the tab owning the active worktree. */
export function selectActiveWorkspaceTabRepoId(
  state: TabsState &
    Pick<
      AppState,
      | 'activeWorktreeId'
      | 'activeRepoId'
      | 'activeWorkspaceExecutionHostId'
      | 'missingWorkspaceTabRepoId'
    >
): string | null {
  if (!state.activeWorktreeId && state.missingWorkspaceTabRepoId) {
    return state.missingWorkspaceTabRepoId
  }
  const key = selectActiveWorkflowWorkspaceKey(state)
  return key && selectWorkspaceTabRepoIds(state).includes(key) ? key : null
}

export type WorkspaceTabLabel = {
  name: string
  /** The parent folder's name, shown dimmed when another tab has the same name (spec H2). */
  parentFolder: string | null
}

export function workspaceTabName(repo: Pick<Repo, 'displayName' | 'path'>): string {
  return repo.displayName.trim() || getRuntimePathBasename(repo.path)
}

export function workspaceTabLabels(repos: readonly Repo[]): Map<string, WorkspaceTabLabel> {
  const counts = new Map<string, number>()
  for (const repo of repos) {
    const key = workspaceTabName(repo).toLocaleLowerCase()
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return new Map(
    repos.map((repo) => {
      const name = workspaceTabName(repo)
      const duplicate = (counts.get(name.toLocaleLowerCase()) ?? 0) > 1
      return [
        repo.id,
        {
          name,
          parentFolder: duplicate
            ? getRuntimePathBasename(resolveRuntimePath(repo.path, '..')) || null
            : null
        }
      ]
    })
  )
}
