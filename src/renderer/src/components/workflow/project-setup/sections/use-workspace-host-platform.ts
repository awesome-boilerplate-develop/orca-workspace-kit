import { useMemo } from 'react'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { resolveRepoExecutionHostPlatform } from '@/runtime/hosts/platform/execution-host-facts'
import { getLocalRepoProjectExecutionRuntimeContext } from '@/runtime/hosts/preflight/local-preflight-context'
import { CLIENT_PLATFORM } from '@/lib/workspace/creation/new-workspace'
import { useRuntimeStatusByEnvironmentId } from '@/store/slices/runtime-status/views/use-runtime-status-view'
import { readRuntimeStatuses } from '@/store/slices/runtime-status/views/runtime-status-owner'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'

type HostPlatformState = Pick<
  AppState,
  'sshConnectionStates' | 'sshStateByEnvironment' | 'projects' | 'repos' | 'settings'
>

function hostPlatform(
  state: HostPlatformState,
  statuses: ReturnType<typeof readRuntimeStatuses>,
  repo: WorkspaceSetupRoot['repo']
): NodeJS.Platform | null {
  const fact = resolveRepoExecutionHostPlatform(state, statuses, repo, () =>
    getLocalRepoProjectExecutionRuntimeContext(
      {
        activeRepoId: null,
        activeWorktreeId: null,
        projects: state.projects,
        repos: state.repos,
        settings: state.settings,
        worktreesByRepo: {}
      },
      repo.id,
      CLIENT_PLATFORM
    )
  )
  return fact.kind === 'known' ? fact.platform : null
}

/** The OS agents run on for this workspace, read once (prompt building); null while the host has not reported it. */
export function readWorkspaceHostPlatform(root: WorkspaceSetupRoot): NodeJS.Platform | null {
  return hostPlatform(useAppStore.getState(), readRuntimeStatuses(), root.repo)
}

/**
 * The OS agents run on for this workspace (an SSH host's, a paired server's, Linux for a WSL project); null while the
 * host has not reported it.
 */
export function useWorkspaceHostPlatform(root: WorkspaceSetupRoot): NodeJS.Platform | null {
  const sshConnectionStates = useAppStore((s) => s.sshConnectionStates)
  const sshStateByEnvironment = useAppStore((s) => s.sshStateByEnvironment)
  const projects = useAppStore((s) => s.projects)
  const repos = useAppStore((s) => s.repos)
  const settings = useAppStore((s) => s.settings)
  const statuses = useRuntimeStatusByEnvironmentId()
  const repo = root.repo
  return useMemo(
    () =>
      hostPlatform(
        { sshConnectionStates, sshStateByEnvironment, projects, repos, settings },
        statuses,
        repo
      ),
    [projects, repo, repos, settings, sshConnectionStates, sshStateByEnvironment, statuses]
  )
}
