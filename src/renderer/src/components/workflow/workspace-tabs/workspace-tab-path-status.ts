import { useEffect, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import {
  getRepoExecutionHostId,
  parseExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import {
  isConfirmedStaleFolderPathStatus,
  type FolderWorkspacePathStatus,
  type FolderWorkspacePathStatusRequest
} from '../../../../../shared/folder-workspaces/folder-workspace-path-status'
import type { FolderWorkspacePathStatusRouteOptions } from '@/store/repos/repo-state'

type PathStatusRoute = {
  request: FolderWorkspacePathStatusRequest
  options: FolderWorkspacePathStatusRouteOptions
}

/** A Repo's folder through the folder-workspace path probe, on the host that owns the repo. */
export function repoPathStatusRoute(
  repo: Pick<Repo, 'path' | 'connectionId' | 'executionHostId'>,
  path: string = repo.path
): PathStatusRoute {
  const host = parseExecutionHostId(getRepoExecutionHostId(repo))
  return {
    request: { scope: 'path', path, connectionId: repo.connectionId ?? null },
    options: { runtimeEnvironmentId: host?.kind === 'runtime' ? host.environmentId : null }
  }
}

/** The last probe answer, fresh or not: a tab keeps its warning until a newer probe says otherwise. */
export function lastKnownRepoPathStatus(
  state: Pick<AppState, 'folderWorkspacePathStatuses' | 'getFolderWorkspacePathStatusCacheKey'>,
  repo: Pick<Repo, 'path' | 'connectionId' | 'executionHostId'>
): FolderWorkspacePathStatus | null {
  const { request, options } = repoPathStatusRoute(repo)
  const key = state.getFolderWorkspacePathStatusCacheKey(request, options)
  return state.folderWorkspacePathStatuses[key]?.status ?? null
}

export function isRepoFolderMissing(
  state: Pick<AppState, 'folderWorkspacePathStatuses' | 'getFolderWorkspacePathStatusCacheKey'>,
  repo: Pick<Repo, 'path' | 'connectionId' | 'executionHostId'>
): boolean {
  return isConfirmedStaleFolderPathStatus(lastKnownRepoPathStatus(state, repo))
}

/** `force` skips the 10s cache, for a check the user just asked for (Locate, opening a tab). */
export function refreshRepoPathStatus(
  repo: Repo,
  force = true
): Promise<FolderWorkspacePathStatus | null> {
  const { request, options } = repoPathStatusRoute(repo)
  return useAppStore.getState().fetchFolderWorkspacePathStatus(request, { ...options, force })
}

/** Probes each tab's folder when the tabs change and whenever the window regains focus (spec H3). */
export function useWorkspaceTabMissingFolders(repos: readonly Repo[]): ReadonlySet<string> {
  useEffect(() => {
    const probe = (): void => {
      // Background checks reuse the 10s cache, so focus changes do not flood a paired server.
      for (const repo of repos) {
        void refreshRepoPathStatus(repo, false)
      }
    }
    probe()
    window.addEventListener('focus', probe)
    return () => window.removeEventListener('focus', probe)
  }, [repos])
  const missingIds = useAppStore(
    useShallow((state) => repos.filter((repo) => isRepoFolderMissing(state, repo)).map((r) => r.id))
  )
  return useMemo(() => new Set(missingIds), [missingIds])
}
