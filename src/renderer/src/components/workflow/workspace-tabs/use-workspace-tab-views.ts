import { useMemo } from 'react'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { selectWorktreeAgentActivitySummary } from '@/components/sidebar/workspace-card/activity/worktree-agent-activity-summary'
import { selectExecutionHostDisplayLabel } from '@/runtime/hosts/display/execution-host-display-label'
import type { Repo } from '../../../../../shared/repository/repo-types'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID
} from '../../../../../shared/execution-host/execution-host'
import {
  findWorkspaceTabRepo,
  selectActiveWorkspaceTabRepoId,
  selectWorkspaceTabRepoIds,
  workspaceTabLabels
} from './workspace-tab-membership'
import { useWorkspaceTabMissingFolders } from './workspace-tab-path-status'
import { selectWorkspaceTabSetupBadge } from './workspace-tab-setup-badge'
import { useWorkspaceTabInstructionsPresence } from './workspace-tab-instructions-presence'
import { workspaceMemberRepos } from '../menu/active-workflow-workspace'
import type { WorkspaceTabView } from './WorkspaceTab'

/** Orca's attention signal (an agent waiting on a permission) across the workspace and its child repos. */
function workspaceNeedsAttention(state: AppState, tabRepoId: string): boolean {
  return workspaceMemberRepos(state, tabRepoId).some((repo) =>
    (selectWorktreesByRepo(state)[repo.id] ?? []).some(
      (worktree) => selectWorktreeAgentActivitySummary(state, worktree.id).hasPermission
    )
  )
}

/** Tabs whose repo is loaded, in saved order; a tab for a repo still loading (a paired server) waits. */
export function useWorkspaceTabViews(): {
  tabs: WorkspaceTabView[]
  activeRepoId: string | null
} {
  const tabRepoIds = useAppStore((s) => selectWorkspaceTabRepoIds(s))
  const allRepos = useAppStore((s) => s.repos)
  const repos = useMemo(
    () =>
      tabRepoIds.flatMap((repoId) => {
        const repo = findWorkspaceTabRepo(allRepos, repoId)
        return repo ? [repo] : []
      }),
    [allRepos, tabRepoIds]
  )
  const activeRepoId = useAppStore(selectActiveWorkspaceTabRepoId)
  const attentionIds = useAppStore(
    useShallow((s) => repos.filter((repo) => workspaceNeedsAttention(s, repo.id)).map((r) => r.id))
  )
  const hostLabels = useAppStore(
    useShallow((s) =>
      repos.map((repo) => {
        const hostId = getRepoExecutionHostId(repo)
        return hostId === LOCAL_EXECUTION_HOST_ID
          ? null
          : selectExecutionHostDisplayLabel(s, hostId)
      })
    )
  )
  const missing = useWorkspaceTabMissingFolders(repos)
  useWorkspaceTabInstructionsPresence(repos)
  const setupBadges = useAppStore(
    useShallow((s) => repos.map((repo) => selectWorkspaceTabSetupBadge(s, repo.id)))
  )
  const tabs = useMemo(() => {
    const labels = workspaceTabLabels(repos)
    return repos.map((repo: Repo, index): WorkspaceTabView => ({
      repoId: repo.id,
      path: repo.path,
      label: labels.get(repo.id) ?? { name: repo.displayName, parentFolder: null },
      hostId: getRepoExecutionHostId(repo),
      hostLabel: hostLabels[index] ?? null,
      active: repo.id === activeRepoId,
      missing: missing.has(repo.id),
      needsAttention: attentionIds.includes(repo.id),
      setupBadge: setupBadges[index] ?? null
    }))
  }, [activeRepoId, attentionIds, hostLabels, missing, repos, setupBadges])
  return { tabs, activeRepoId }
}
