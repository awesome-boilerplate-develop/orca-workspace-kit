// Project Setup on a paired host: the + folder probe (F3), `git init` (F4) and the guarded setup host ops.
import { defineMethod } from '../../core'
import { getRepoRoutingConnectionId } from '../../../../../shared/execution-host/execution-host'
import { hostQualifiedRepoSelector } from '../../../workspaces/catalog/runtime-repo-selector'
import {
  RepoInitGit,
  RepoInspectFolder,
  RepoWorkspaceSetupHostOp
} from '../../../../../shared/rpc-contract/projects/repo-params'

export const WORKSPACE_SETUP_RPC_METHODS = [
  defineMethod({
    name: 'repo.initGit',
    permission: 'workspace',
    params: RepoInitGit,
    handler: async (params, { runtime }) => {
      const repo = await runtime.showRepo(hostQualifiedRepoSelector(params.repo, params.repoHostId))
      if (getRepoRoutingConnectionId(repo)) {
        throw new Error('This workspace is not on this host.')
      }
      const [{ initWorkspaceGitRepository }, { awaitWindowsHostGitEnvironmentReady }] =
        await Promise.all([
          import('../../../../git/repositories/workspace-git-setup'),
          import('../../../../git/command-runner/host-routing/windows-host-git-environment')
        ])
      await awaitWindowsHostGitEnvironmentReady({ cwd: repo.path })
      return initWorkspaceGitRepository(repo.path)
    }
  }),
  defineMethod({
    name: 'repo.workspaceSetupHostOp',
    permission: 'workspace',
    params: RepoWorkspaceSetupHostOp,
    handler: async (params, { runtime }) => {
      const repo = await runtime.showRepo(hostQualifiedRepoSelector(params.repo, params.repoHostId))
      if (getRepoRoutingConnectionId(repo)) {
        throw new Error('Project Setup does not run on SSH hosts yet.')
      }
      const [{ parseWorkspaceSetupHostOp }, { runWorkspaceSetupHostOp }, host] = await Promise.all([
        import('../../../../../shared/workflow/workspace-setup-host-ops'),
        import('../../../../workspaces/setup-apply/workspace-setup-host-ops'),
        import('../../../../git/command-runner/host-routing/windows-host-git-environment')
      ])
      await host.awaitWindowsHostGitEnvironmentReady({ cwd: repo.path })
      return runWorkspaceSetupHostOp(
        repo.path,
        params.expectedRootPath,
        parseWorkspaceSetupHostOp(params.op)
      )
    }
  }),
  defineMethod({
    name: 'repo.inspectFolder',
    permission: 'workspace',
    params: RepoInspectFolder,
    handler: async (params, { runtime }) => {
      const { inspectWorkspaceFolder } =
        await import('../../../../workspaces/catalog/workspace-folder-inspection')
      return inspectWorkspaceFolder({ getRepos: () => runtime.listRepos() }, params.path)
    }
  })
]
