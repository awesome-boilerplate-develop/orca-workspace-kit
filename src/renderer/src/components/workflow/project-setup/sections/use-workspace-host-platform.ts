import { useMemo } from 'react'
import { useAppStore } from '@/store'
import { resolveRepoExecutionHostPlatform } from '@/runtime/hosts/platform/execution-host-facts'
import { getLocalRepoProjectExecutionRuntimeContext } from '@/runtime/hosts/preflight/local-preflight-context'
import { CLIENT_PLATFORM } from '@/lib/workspace/creation/new-workspace'
import { useRuntimeStatusByEnvironmentId } from '@/store/slices/runtime-status/views/use-runtime-status-view'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'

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
  return useMemo(() => {
    const fact = resolveRepoExecutionHostPlatform(
      { sshConnectionStates, sshStateByEnvironment },
      statuses,
      repo,
      () =>
        getLocalRepoProjectExecutionRuntimeContext(
          {
            activeRepoId: null,
            activeWorktreeId: null,
            projects,
            repos,
            settings,
            worktreesByRepo: {}
          },
          repo.id,
          CLIENT_PLATFORM
        )
    )
    return fact.kind === 'known' ? fact.platform : null
  }, [projects, repo, repos, settings, sshConnectionStates, sshStateByEnvironment, statuses])
}
