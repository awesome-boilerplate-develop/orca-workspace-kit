// The Apply run's state in the store, always addressed by runId, and the root it was reviewed against.
import { useAppStore } from '@/store'
import { extractIpcErrorMessage } from '@/runtime/errors/ipc-error'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { normalizeRuntimePathForComparison } from '../../../../../../shared/file-access/cross-platform-path'
import type {
  WorkspaceSetupApplyRun,
  WorkspaceSetupApplyTaskState
} from '../../../../../../shared/workflow/workspace-setup-session'
import { redactUrlCredentials } from '../../../../../../shared/workflow/workspace-setup-url'
import { resolveWorkspaceSetupRoot, type WorkspaceSetupRoot } from './workspace-setup-root'

export function store() {
  return useAppStore.getState()
}
export function currentRun(workspaceKey: string): WorkspaceSetupApplyRun | null {
  return store().workspaceSetupByWorkspace[workspaceKey]?.apply ?? null
}
/** Every write is fenced by runId: a stale loop can never touch a newer run's rows. */
export function updateRun(
  workspaceKey: string,
  runId: string,
  update: (run: WorkspaceSetupApplyRun) => WorkspaceSetupApplyRun
): void {
  store().setWorkspaceSetupApply(workspaceKey, (run) =>
    run && run.runId === runId ? update(run) : run
  )
}
export function updateTask(
  workspaceKey: string,
  runId: string,
  taskId: string,
  update: Partial<Pick<WorkspaceSetupApplyTaskState, 'status' | 'error'>>
): void {
  updateRun(workspaceKey, runId, (run) => ({
    ...run,
    tasks: run.tasks.map((task) => (task.id === taskId ? { ...task, ...update } : task))
  }))
}
export function errorText(error: unknown): string {
  return redactUrlCredentials(
    extractIpcErrorMessage(error, error instanceof Error ? error.message : String(error))
  )
}
/** The row Apply stops on: the first one neither done nor skipped. */
export function currentRow(run: WorkspaceSetupApplyRun): WorkspaceSetupApplyTaskState | null {
  return run.tasks.find((task) => task.status !== 'done' && task.status !== 'skipped') ?? null
}
/** The workspace still resolves to the root, repo and host Review used; anything else refuses every row. */
export function pinnedRoot(
  workspaceKey: string,
  run: WorkspaceSetupApplyRun
): WorkspaceSetupRoot | null {
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  return root &&
    root.repo.id === run.root.repoId &&
    getRepoExecutionHostId(root.repo) === run.root.executionHostId &&
    normalizeRuntimePathForComparison(root.rootPath) ===
      normalizeRuntimePathForComparison(run.root.rootPath)
    ? root
    : null
}
