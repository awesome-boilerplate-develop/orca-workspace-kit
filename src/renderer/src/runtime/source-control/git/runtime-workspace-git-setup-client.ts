import type { Repo } from '../../../../../shared/repository/repo-types'
import {
  parseExecutionHostId,
  getRepoExecutionHostId,
  getRepoRoutingConnectionId
} from '../../../../../shared/execution-host/execution-host'
import { callRuntimeRpc } from '../../rpc/calls/runtime-rpc-call'
import { runtimeTargetForOwnerEnvironment } from '../../rpc/targets/runtime-client-target'

/** F4 `repos:initGit` / `repo.initGit` on the host that owns the folder project. Never commits. */
export async function initRuntimeWorkspaceGit(repo: Repo): Promise<{ initialized: boolean }> {
  if (getRepoRoutingConnectionId(repo)) {
    throw new Error('Running git init on an SSH host is not supported yet.')
  }
  const host = parseExecutionHostId(getRepoExecutionHostId(repo))
  const target = runtimeTargetForOwnerEnvironment(
    host?.kind === 'runtime' ? host.environmentId : null
  )
  if (target.kind === 'local') {
    return window.api.repos.initGit({ repoId: repo.id })
  }
  return callRuntimeRpc<{ initialized: boolean }>(
    target,
    'repo.initGit',
    { repo: repo.id },
    { timeoutMs: 30_000 }
  )
}
