import { translate } from '@/i18n/i18n'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import type { WorkspaceSetupPlanProblem } from '../../../../../../shared/workflow/workspace-setup-plan'
import { buildWorkspaceSetupPlan } from '../../../../../../shared/workflow/workspace-setup-plan'
import type { WorkspaceSetupApplyRun } from '../../../../../../shared/workflow/workspace-setup-session'
import { readWorkspaceSetupPlanInput } from './workspace-setup-plan-inputs'
import { executeWorkspaceSetupTask } from './workspace-setup-apply-tasks'
import { finish, stopForAttention } from './workspace-setup-apply-finish'
import {
  currentRow,
  currentRun,
  errorText,
  pinnedRoot,
  store,
  updateRun,
  updateTask
} from './workspace-setup-apply-state'
import { resolveWorkspaceSetupRoot } from './workspace-setup-root'

export type WorkspaceSetupApplyStart =
  | { ok: true }
  | { ok: false; problems: WorkspaceSetupPlanProblem[] }
  | { ok: false; message: string }

/** Claimed synchronously, before any await, so two Applies (or Retry during Apply) can never run side by side. */
const claims = new Map<string, string>()

/**
 * Review & Apply (3.9): builds the plan once from the host's facts, records every row with its intent (op), and
 * runs them in order. Rows the disk already satisfies start done; Retry later runs exactly the recorded rows.
 */
export async function startWorkspaceSetupApply(
  workspaceKey: string,
  options: { background?: boolean } = {}
): Promise<WorkspaceSetupApplyStart> {
  if (claims.has(workspaceKey) || currentRun(workspaceKey)?.state === 'running') {
    return { ok: true }
  }
  const runId = createNonSecureContextUuid()
  claims.set(workspaceKey, runId)
  let started = false
  try {
    const session = store().workspaceSetupByWorkspace[workspaceKey]
    const root = resolveWorkspaceSetupRoot(workspaceKey)
    if (!session || !root) {
      return {
        ok: false,
        message: translate(
          'workflow.setup.apply.noRoot',
          'Orca cannot reach this workspace’s folder.'
        )
      }
    }
    const plan = buildWorkspaceSetupPlan(await readWorkspaceSetupPlanInput(root, session))
    if (plan.problems.length > 0) {
      return { ok: false, problems: plan.problems }
    }
    const run: WorkspaceSetupApplyRun = {
      runId,
      startedAt: Date.now(),
      root: {
        repoId: root.repo.id,
        executionHostId: getRepoExecutionHostId(root.repo),
        rootPath: root.rootPath
      },
      background: options.background === true,
      state: 'running',
      attention: null,
      tasks: plan.tasks.map((task) => ({
        id: task.id,
        kind: task.kind,
        label: task.label,
        target: task.target,
        op: task.op,
        skippable: task.skippable,
        status: task.changed ? 'pending' : 'done',
        error: null
      }))
    }
    // Only onto the session this plan was built from: a session cancelled or replaced meanwhile gets nothing.
    if (
      !store().transitionWorkspaceSetupSession(workspaceKey, session, { ...session, apply: run })
    ) {
      return {
        ok: false,
        message: translate(
          'workflow.setup.apply.sessionChanged',
          'Setup changed while Orca was reviewing it. Review again.'
        )
      }
    }
    started = true
    void runLoop(workspaceKey, runId)
    return { ok: true }
  } catch (error) {
    return { ok: false, message: errorText(error) }
  } finally {
    if (!started && claims.get(workspaceKey) === runId) {
      claims.delete(workspaceKey)
    }
  }
}

/**
 * Retry the current failed row (only that one), or, with `taskId: null` when every row is finished but the run still
 * needs attention, re-run the final readiness check. Finished rows are never re-run.
 */
export function retryWorkspaceSetupApply(workspaceKey: string, taskId: string | null): boolean {
  const run = currentRun(workspaceKey)
  if (!run || claims.has(workspaceKey) || run.state !== 'needs-attention') {
    return false
  }
  const row = currentRow(run)
  if (row ? row.status !== 'failed' || row.id !== taskId : taskId !== null) {
    return false
  }
  claims.set(workspaceKey, run.runId)
  updateRun(workspaceKey, run.runId, (current) => ({
    ...current,
    state: 'running',
    attention: null,
    tasks: current.tasks.map((task) =>
      task.id === row?.id ? { ...task, status: 'pending', error: null } : task
    )
  }))
  void runLoop(workspaceKey, run.runId)
  return true
}

/** Skip the current failed row when it is optional; rows the rest depends on cannot be skipped. */
export function skipWorkspaceSetupTask(workspaceKey: string, taskId: string): boolean {
  const run = currentRun(workspaceKey)
  const row = run ? currentRow(run) : null
  if (
    !run ||
    !row ||
    claims.has(workspaceKey) ||
    row.id !== taskId ||
    row.status !== 'failed' ||
    !row.skippable
  ) {
    return false
  }
  claims.set(workspaceKey, run.runId)
  updateRun(workspaceKey, run.runId, (current) => ({
    ...current,
    state: 'running',
    attention: null,
    tasks: current.tasks.map((task) => (task.id === taskId ? { ...task, status: 'skipped' } : task))
  }))
  void runLoop(workspaceKey, run.runId)
  return true
}

/** Run in background (3.9): the run keeps going; a failure or the end then toasts instead of showing inline. */
export function setWorkspaceSetupApplyBackground(workspaceKey: string, background: boolean): void {
  const run = currentRun(workspaceKey)
  if (run) {
    updateRun(workspaceKey, run.runId, (current) => ({ ...current, background }))
  }
}

/** Done (3.9): the run finished ready on screen; drop the session and its draft (D5). */
export function dismissWorkspaceSetupApply(workspaceKey: string): void {
  const session = store().workspaceSetupByWorkspace[workspaceKey]
  if (session?.apply?.state === 'done') {
    store().transitionWorkspaceSetupSession(workspaceKey, session, null)
  }
}

export function isWorkspaceSetupApplyRunning(workspaceKey: string): boolean {
  return claims.has(workspaceKey)
}

async function runLoop(workspaceKey: string, runId: string): Promise<void> {
  try {
    for (;;) {
      const run = currentRun(workspaceKey)
      if (!run || run.runId !== runId) {
        return
      }
      const row = currentRow(run)
      if (!row) {
        await finish(workspaceKey, run)
        return
      }
      if (row.status === 'failed') {
        stopForAttention(workspaceKey, runId)
        return
      }
      const root = pinnedRoot(workspaceKey, run)
      updateTask(workspaceKey, runId, row.id, { status: 'running', error: null })
      try {
        if (!root) {
          throw new Error(
            translate(
              'workflow.setup.apply.rootMoved',
              'This workspace is no longer the folder setup reviewed. Review setup again.'
            )
          )
        }
        await executeWorkspaceSetupTask(workspaceKey, root, run, row)
        updateTask(workspaceKey, runId, row.id, { status: 'done', error: null })
      } catch (error) {
        updateTask(workspaceKey, runId, row.id, { status: 'failed', error: errorText(error) })
      } finally {
        store().setWorkspaceSetupTaskLiveProgress(workspaceKey, row.id, null)
      }
    }
  } finally {
    if (claims.get(workspaceKey) === runId) {
      claims.delete(workspaceKey)
    }
  }
}

/**
 * Close (Needs attention or Done): the member accepts the result as it is. The session and its draft go; files
 * already written stay. Refused while a run is active.
 */
export function closeWorkspaceSetupApply(workspaceKey: string): boolean {
  const session = store().workspaceSetupByWorkspace[workspaceKey]
  if (!session?.apply || claims.has(workspaceKey) || session.apply.state === 'running') {
    return false
  }
  return store().transitionWorkspaceSetupSession(workspaceKey, session, null)
}
