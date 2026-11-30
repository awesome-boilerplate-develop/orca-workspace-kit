import { useEffect, useMemo } from 'react'
import { useAppStore } from '@/store/index'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import {
  useWorkspaceRepos,
  type WorkspaceRepos
} from '@/components/workflow/menu/workspace-child-repos'
import { workspaceRepoCards, type WorkspaceRepoCard } from './workspace-repo-card-order'

/**
 * The active workspace's repo cards, listing any repo whose checkouts Orca has not loaded yet (child repos join
 * the catalog unlisted), so whichever panel opens first is complete.
 */
export function useWorkspaceRepoCards(): {
  workspace: WorkspaceRepos | null
  cards: WorkspaceRepoCard[]
} {
  const activeWorktreeId = useAppStore((state) => state.activeWorktreeId)
  const workspace = useWorkspaceRepos(activeWorktreeId)
  const worktreesByRepo = useAppStore(selectWorktreesByRepo)
  const fetchWorktrees = useAppStore((state) => state.fetchWorktrees)
  const cards = useMemo(
    () =>
      workspace && activeWorktreeId
        ? workspaceRepoCards(workspace, worktreesByRepo, activeWorktreeId)
        : [],
    [workspace, worktreesByRepo, activeWorktreeId]
  )
  const unlisted = useMemo(
    () =>
      workspace
        ? [workspace.root.repo, ...workspace.childRepos].filter(
            (repo) => repo !== null && worktreesByRepo[repo.id] === undefined
          )
        : [],
    [workspace, worktreesByRepo]
  )
  useEffect(() => {
    for (const repo of unlisted) {
      if (repo && workspace) {
        void fetchWorktrees(repo.id, { executionHostId: workspace.root.executionHostId })
      }
    }
  }, [unlisted, workspace, fetchWorktrees])
  return { workspace, cards }
}
