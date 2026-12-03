import { useAppStore } from '@/store'
import { joinPath } from '@/lib/path'
import type { RuntimeFileOperationArgs } from '@/runtime/files/runtime-file-client-types'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import { translate } from '@/i18n/i18n'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { RuntimeRpcCallError } from '@/runtime/rpc/calls/runtime-rpc-result'
import { runtimeTargetForOwnerEnvironment } from '@/runtime/rpc/targets/runtime-client-target'
import {
  getRepoExecutionHostId,
  getRepoRoutingConnectionId,
  parseExecutionHostId
} from '../../../../../../shared/execution-host/execution-host'
import type {
  WorkspaceSetupHostOp,
  WorkspaceSetupHostOpResult
} from '../../../../../../shared/workflow/workspace-setup-host-ops'
import type { WorkspaceSetupHostSupport } from '../../../../../../shared/workflow/workspace-setup-plan'
import {
  normalizeRuntimePathForComparison,
  relativePathInsideRoot
} from '../../../../../../shared/file-access/cross-platform-path'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import {
  selectWorkflowWorkspaceRoot,
  type WorkflowWorkspaceRoot
} from '../../menu/active-workflow-workspace'
import { workspaceRootFileContext } from '../../workspace-kit/workspace-root-scope'

/** A workspace root Project Setup can act on: a registered Repo (D1) on a host Orca can reach. */
export type WorkspaceSetupRoot = WorkflowWorkspaceRoot & {
  repo: Repo
  files: RuntimeFileOperationArgs
  /** Paired server owning the root, or null for this computer (and its SSH targets). */
  runtimeEnvironmentId: string | null
}

export function resolveWorkspaceSetupRoot(workspaceKey: string): WorkspaceSetupRoot | null {
  const root = selectWorkflowWorkspaceRoot(useAppStore.getState(), workspaceKey)
  if (!root?.repo) {
    return null
  }
  const files = workspaceRootFileContext(root)
  if (!files) {
    return null
  }
  const host = parseExecutionHostId(getRepoExecutionHostId(root.repo))
  return {
    ...root,
    repo: root.repo,
    files,
    runtimeEnvironmentId: host?.kind === 'runtime' ? host.environmentId : null
  }
}

/**
 * The workspace's live setup session, or null. A session saved for another folder (the root was relocated or
 * moved) is stale: its draft no longer describes this root.
 */
export function selectWorkspaceSetupSession(workspaceKey: string): WorkspaceSetupSession | null {
  const session = useAppStore.getState().workspaceSetupByWorkspace[workspaceKey]
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (!session || !root) {
    return null
  }
  return normalizeRuntimePathForComparison(session.rootPath) ===
    normalizeRuntimePathForComparison(root.rootPath)
    ? session
    : null
}

/** Absolute host path of a root-relative draft path (`/` separators; `.` is the root). */
export function workspaceSetupPath(
  root: Pick<WorkspaceSetupRoot, 'rootPath'>,
  path: string
): string {
  return path === WORKSPACE_ROOT_REPO_PATH ? root.rootPath : joinPath(root.rootPath, path)
}

/** Root-relative `/` path of a host path under the root; null outside it. */
export function workspaceRelativeSetupPath(
  root: Pick<WorkspaceSetupRoot, 'rootPath'>,
  absolutePath: string
): string | null {
  const relative = relativePathInsideRoot(root.rootPath, absolutePath)
  if (relative === null) {
    return null
  }
  return relative === '' ? WORKSPACE_ROOT_REPO_PATH : relative.replace(/\\/g, '/')
}

/** Root-relative paths of the Orca projects inside this root on its host (D14), the root excluded. */
export function registeredChildRepoPaths(root: WorkspaceSetupRoot): Set<string> {
  const host = getRepoExecutionHostId(root.repo)
  const rootKey = normalizeRuntimePathForComparison(root.rootPath)
  const paths = new Set<string>()
  for (const repo of useAppStore.getState().repos) {
    if (
      getRepoExecutionHostId(repo) !== host ||
      normalizeRuntimePathForComparison(repo.path) === rootKey
    ) {
      continue
    }
    const relative = workspaceRelativeSetupPath(root, repo.path)
    if (relative && relative !== WORKSPACE_ROOT_REPO_PATH) {
      paths.add(relative)
    }
  }
  return paths
}

/** Phase 1 decision: Apply runs locally and on paired servers that serve the setup host ops, never on SSH hosts. */
export function workspaceSetupHostSupport(root: WorkspaceSetupRoot): WorkspaceSetupHostSupport {
  return getRepoRoutingConnectionId(root.repo)
    ? {
        supported: false,
        reason: translate(
          'workflow.setup.host.ssh',
          'Applying setup on SSH hosts is not supported yet.'
        )
      }
    : { supported: true }
}

/** The host did not answer because it does not know the setup ops (an older Orca there). */
export class WorkspaceSetupHostOutdatedError extends Error {}

export function workspaceSetupHostOutdated(): WorkspaceSetupHostOutdatedError {
  return new WorkspaceSetupHostOutdatedError(
    translate(
      'workflow.setup.host.outdated',
      'Aurox on this workspace’s host is too old to apply setup. Update Aurox there.'
    )
  )
}

/** One setup op on the root's own host, pinned to the root path Review used. */
export async function callWorkspaceSetupHostOp<K extends WorkspaceSetupHostOp['op']>(
  root: WorkspaceSetupRoot,
  op: Extract<WorkspaceSetupHostOp, { op: K }>,
  expectedRootPath: string = root.rootPath
): Promise<WorkspaceSetupHostOpResult[K]> {
  const support = workspaceSetupHostSupport(root)
  if (!support.supported) {
    throw new Error(support.reason)
  }
  const target = runtimeTargetForOwnerEnvironment(root.runtimeEnvironmentId)
  const request = { repoId: root.repo.id, expectedRootPath, op }
  let result: unknown
  if (target.kind === 'local') {
    result = await window.api.repos.workspaceSetupHostOp(request)
  } else {
    try {
      result = await callRuntimeRpc<unknown>(
        target,
        'repo.workspaceSetupHostOp',
        { repo: root.repo.id, expectedRootPath, op },
        { timeoutMs: op.op === 'inspect' ? 60_000 : 30_000 }
      )
    } catch (error) {
      if (error instanceof RuntimeRpcCallError && error.code === 'method_not_found') {
        throw workspaceSetupHostOutdated()
      }
      throw error
    }
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the host answers op K with WorkspaceSetupHostOpResult[K] (runWorkspaceSetupHostOp).
  return result as WorkspaceSetupHostOpResult[K]
}
