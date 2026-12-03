import { consumedSetupDrafts } from './workspace-setup-drafts-cleanup'
import { translate } from '@/i18n/i18n'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import type { WorkspaceSetupPlanProblem } from '../../../../../../shared/workflow/workspace-setup-plan'
import {
  buildWorkspaceSetupPlan,
  workspaceSetupPlanSignature
} from '../../../../../../shared/workflow/workspace-setup-plan'
import type {
  WorkspaceSetupApplyRun,
  WorkspaceSetupApplyTaskState
} from '../../../../../../shared/workflow/workspace-setup-session'
import { readWorkspaceSetupPlanInput } from './workspace-setup-plan-inputs'
import { settingsBaselineHolds } from './workspace-settings-seed'
import { executeWorkspaceSetupTask } from './workspace-setup-apply-tasks'
import { finish, stopForAttention } from './workspace-setup-apply-finish'
import {
  currentRow,
  currentRun,
  errorText,
  pinnedRoot,
  setWorkspaceSetupRunOnScreen,
  store,
  updateRun,
  updateTask,
  setWorkspaceSetupApplyStarting
} from './workspace-setup-apply-state'
import { resolveWorkspaceSetupRoot } from './workspace-setup-root'
import { isFileLeftAsIs } from '../wizard/apply-error-message'

export type WorkspaceSetupApplyStart =
  | { ok: true }
  | { ok: false; problems: WorkspaceSetupPlanProblem[] }
  /**
   * `stale`: the plan built now differs from the one the member reviewed; show the new one first. `externalChange`:
   * settings mode, `.workspace/instructions.md` changed on disk since the edits started; reload before applying.
   */
  | { ok: false; message: string; stale?: true; externalChange?: true }

/** Claimed synchronously, before any await, so two Applies (or Retry during Apply) can never run side by side. */
const claims = new Map<string, string>()

/**
 * Review & Apply (3.9): builds the plan once from the host's facts, records every row with its intent (op), and
 * runs them in order. Rows the disk already satisfies start done; Retry later runs exactly the recorded rows.
 */
export async function startWorkspaceSetupApply(
  workspaceKey: string,
  options: {
    /**
     * Asked when the run is installed, after the plan is rebuilt: true only if the caller's run view is on screen
     * then. Without it (or false) the run starts as a background run (toast, banner).
     */
    foreground?: () => boolean
    /** The view that will show the run; its later release (leaving, unmount) makes the run a background one. */
    owner?: string
    reviewedSignature?: string
  } = {}
): Promise<WorkspaceSetupApplyStart> {
  if (claims.has(workspaceKey) || currentRun(workspaceKey)?.state === 'running') {
    return { ok: true }
  }
  const runId = createNonSecureContextUuid()
  claims.set(workspaceKey, runId)
  setWorkspaceSetupApplyStarting(workspaceKey, true)
  let started = false
  try {
    const session = store().workspaceSetupByWorkspace[workspaceKey]
    const root = resolveWorkspaceSetupRoot(workspaceKey)
    if (!session || !root) {
      return {
        ok: false,
        message: translate(
          'workflow.setup.apply.noRoot',
          'Aurox cannot reach this workspace’s folder.'
        )
      }
    }
    const input = await readWorkspaceSetupPlanInput(root, session)
    const plan = buildWorkspaceSetupPlan(input)
    // A host Apply cannot run on (SSH) has no facts to compare; its own problem is the answer below.
    if (
      input.host.supported &&
      session.settingsBaseline &&
      !settingsBaselineHolds(session.settingsBaseline, input.facts)
    ) {
      return {
        ok: false,
        externalChange: true,
        message:
          session.mode === 'settings'
            ? translate(
                'workflow.setup.settings.externalChange',
                '.workspace/instructions.md changed on disk since you started editing. Reload to keep your changes on top of it.'
              )
            : translate(
                'workflow.setup.apply.rerunBaselineChanged',
                '.workspace/instructions.md changed on disk since this setup started. Close it and run guided setup again to start from the new file.'
              )
      }
    }
    if (plan.problems.length > 0) {
      return { ok: false, problems: plan.problems }
    }
    if (
      options.reviewedSignature !== undefined &&
      workspaceSetupPlanSignature(plan) !== options.reviewedSignature
    ) {
      return {
        ok: false,
        stale: true,
        message: translate(
          'workflow.setup.apply.changedSinceReview',
          'Setup changed since you reviewed it. Check the updated list below, then Apply again.'
        )
      }
    }
    // Visibility is read now, not at the press: a member who left during the rebuild gets a background run.
    const foreground = options.foreground?.() === true
    const run: WorkspaceSetupApplyRun = {
      runId,
      startedAt: Date.now(),
      root: {
        repoId: root.repo.id,
        executionHostId: getRepoExecutionHostId(root.repo),
        rootPath: root.rootPath
      },
      background: !foreground,
      state: 'running',
      attention: null,
      consumedDrafts: consumedSetupDrafts(session),
      tasks: plan.tasks.map((task) => ({
        id: task.id,
        kind: task.kind,
        label: task.label,
        target: task.target,
        op: task.op,
        skippable: task.skippable,
        ...(task.needs ? { needs: task.needs } : {}),
        status: task.changed ? 'pending' : 'done',
        changed: task.changed,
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
          'Setup changed while Aurox was reviewing it. Review again.'
        )
      }
    }
    started = true
    setWorkspaceSetupRunOnScreen(workspaceKey, runId, foreground, options.owner)
    void runLoop(workspaceKey, runId)
    return { ok: true }
  } catch (error) {
    return { ok: false, message: errorText(error) }
  } finally {
    setWorkspaceSetupApplyStarting(workspaceKey, false)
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
  // With every row finished, Retry also re-queues the skipped rows: the member may have fixed what failed there.
  // A re-queued clone also re-queues registration, which left the skipped clone out (D14).
  const requeued = (task: WorkspaceSetupApplyTaskState): boolean =>
    task.id === row?.id || (!row && task.status === 'skipped')
  updateRun(workspaceKey, run.runId, (current) => {
    const reRegister = current.tasks.some((task) => requeued(task) && task.kind === 'clone')
    return {
      ...current,
      state: 'running',
      attention: null,
      tasks: current.tasks.map((task) =>
        requeued(task) || (reRegister && task.op.type === 'register-repos')
          ? { ...task, status: 'pending', error: null }
          : task
      )
    }
  })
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
    setWorkspaceSetupRunOnScreen(workspaceKey, run.runId, !background)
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
      // A row that waits on another (a rule moved out only once it is written elsewhere) never runs past a skip.
      if (row.needs?.some((id) => run.tasks.find((task) => task.id === id)?.status !== 'done')) {
        updateTask(workspaceKey, runId, row.id, {
          status: 'skipped',
          error: translate(
            'workflow.setup.apply.needsSkipped',
            'Left as it was: a row it depends on was skipped.'
          )
        })
        continue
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
        const message = errorText(error)
        // A file Aurox cannot change safely stays as it is; the rest of setup goes on, and Apply reports it as skipped.
        updateTask(workspaceKey, runId, row.id, {
          status: row.skippable && isFileLeftAsIs(message) ? 'skipped' : 'failed',
          error: message
        })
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
