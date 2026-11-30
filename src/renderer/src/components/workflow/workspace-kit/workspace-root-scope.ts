import { useAppStore } from '@/store/index'
import { resolveWorktreeOperationRouteForHost } from '@/lib/workspace/ownership/worktree-operation-route'
import { captureWorktreeOperationGenerationSnapshot } from '@/lib/workspace/ownership/worktree-operation-generation'
import { runtimeTargetForOwnerEnvironment } from '@/runtime/rpc/targets/runtime-client-target'
import { runtimeEnvironmentSupportsCapability } from '@/runtime/rpc/compatibility/runtime-capability-proof'
import type { RuntimeFileOperationArgs } from '@/runtime/files/runtime-file-client-types'
import type { OpenFile } from '@/store/slices/editor/types/open-file'
import {
  getSshTargetIdForExecutionHost,
  LOCAL_EXECUTION_HOST_ID
} from '../../../../../shared/execution-host/execution-host'
import { WORKFLOW_TAB_CAPABILITY } from '../../../../../shared/workflow/workflow-tab-capability'
import type { WorkflowWorkspaceRoot } from '../menu/active-workflow-workspace'

type RootLocation = Pick<WorkflowWorkspaceRoot, 'rootWorktreeId' | 'rootPath' | 'executionHostId'>

function rootRoute(root: RootLocation) {
  return resolveWorktreeOperationRouteForHost(
    useAppStore.getState(),
    root.rootWorktreeId,
    root.executionHostId
  )
}

/** File access to a workspace root, pinned to the root's host so reads and actions never reach a same-id twin. */
export function workspaceRootFileContext(root: RootLocation): RuntimeFileOperationArgs | null {
  const route = rootRoute(root)
  if (!route) {
    // An unlisted local root (its worktrees not loaded yet) is still this machine's folder.
    return root.executionHostId === LOCAL_EXECUTION_HOST_ID
      ? {
          target: { kind: 'local' },
          worktreeId: root.rootWorktreeId,
          worktreePath: root.rootPath
        }
      : null
  }
  return {
    target: runtimeTargetForOwnerEnvironment(route.runtimeEnvironmentId),
    worktreeId: root.rootWorktreeId,
    worktreePath: root.rootPath,
    connectionId: getSshTargetIdForExecutionHost(route.executionHostId) ?? undefined
  }
}

/** Owner stamp for a view or file of this root, like the Git Graph's; empty when the root has no route yet. */
export function rootOwnerStamp(
  root: RootLocation
): Pick<OpenFile, 'runtimeEnvironmentId' | 'operationProvenance'> {
  const route = rootRoute(root)
  return route
    ? {
        runtimeEnvironmentId: route.runtimeEnvironmentId,
        operationProvenance: {
          generation: captureWorktreeOperationGenerationSnapshot(route),
          ownershipProjection: 'explicit'
        }
      }
    : {}
}

/** The root checkout on the root's own host is the selected workspace; a same-id twin elsewhere is not. */
export function isRootActive(root: RootLocation): boolean {
  const state = useAppStore.getState()
  return (
    state.activeWorktreeId === root.rootWorktreeId &&
    (state.activeWorkspaceExecutionHostId ?? LOCAL_EXECUTION_HOST_ID) === root.executionHostId
  )
}

export type WorkflowTabSupport = 'supported' | 'unsupported' | 'unavailable'

/** Like the Git Graph: a paired server must draw `workflow` tabs before one is opened in its layout. Never rejects. */
export async function probeWorkflowTabSupport(root: RootLocation): Promise<WorkflowTabSupport> {
  const context = workspaceRootFileContext(root)
  // No route: the tab opens to say the host is unavailable; only a server that answers "no" refuses.
  if (context?.target.kind !== 'environment') {
    return 'supported'
  }
  try {
    const supported = await runtimeEnvironmentSupportsCapability(
      context.target.environmentId,
      WORKFLOW_TAB_CAPABILITY
    )
    return supported ? 'supported' : 'unsupported'
  } catch {
    return 'unavailable'
  }
}
