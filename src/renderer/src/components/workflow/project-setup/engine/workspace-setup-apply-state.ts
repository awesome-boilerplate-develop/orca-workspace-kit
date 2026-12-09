// The Apply run's state in the store, always addressed by runId, and the root it was reviewed against.
import { toast } from 'sonner'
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

/** One Needs attention toast per workspace, so a later one replaces it and showing the run clears it. */
export function workspaceSetupAttentionToastId(workspaceKey: string): string {
  return `workspace-setup-attention:${workspaceKey}`
}

/**
 * The run whose Apply view is on screen, per workspace, and the view that shows it (`owner`, one per wizard
 * instance). Any other run, or none, is a background run.
 */
const runsOnScreen = new Map<string, { runId: string; owner: string }>()

function syncBackgroundFlag(workspaceKey: string, runId: string): void {
  const background = runsOnScreen.get(workspaceKey)?.runId !== runId
  updateRun(workspaceKey, runId, (run) =>
    run.background === background ? run : { ...run, background }
  )
}

/**
 * The Apply view `owner` shows run `runId` (or stops showing it). This is the authority for toasts and for keeping a
 * finished run on screen until Done; the run's persisted `background` flag follows it for the banner and restarts.
 * A release only takes effect for the same run and owner, so a hidden copy never clears the shown one's claim.
 * Without `owner` (Run in background) the release is unconditional.
 */
export function setWorkspaceSetupRunOnScreen(
  workspaceKey: string,
  runId: string,
  onScreen: boolean,
  owner?: string
): void {
  const current = runsOnScreen.get(workspaceKey)
  if (onScreen) {
    runsOnScreen.set(workspaceKey, { runId, owner: owner ?? 'engine' })
    // The member is looking at the run now; a background failure toast for it has done its job.
    toast.dismiss(workspaceSetupAttentionToastId(workspaceKey))
  } else if (current?.runId === runId && (owner === undefined || current.owner === owner)) {
    runsOnScreen.delete(workspaceKey)
  }
  syncBackgroundFlag(workspaceKey, runId)
}

/** Wizard instances on screen now, by owner token (kept in effects, read when a run is installed). */
const viewsOnScreen = new Set<string>()

export function setWorkspaceSetupViewOnScreen(owner: string, onScreen: boolean): void {
  if (onScreen) {
    viewsOnScreen.add(owner)
  } else {
    viewsOnScreen.delete(owner)
  }
}

export function isWorkspaceSetupViewOnScreen(owner: string): boolean {
  return viewsOnScreen.has(owner)
}

/** The wizard `owner` was left (hidden, unmounted): whatever run it showed becomes a background run. */
export function releaseWorkspaceSetupRunView(workspaceKey: string, owner: string): void {
  const current = runsOnScreen.get(workspaceKey)
  if (current?.owner === owner) {
    runsOnScreen.delete(workspaceKey)
    syncBackgroundFlag(workspaceKey, current.runId)
  }
}

export function isWorkspaceSetupRunInBackground(workspaceKey: string, runId: string): boolean {
  return runsOnScreen.get(workspaceKey)?.runId !== runId
}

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
  update: Partial<Pick<WorkspaceSetupApplyTaskState, 'status' | 'error' | 'itemResults'>>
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

/** Workspaces whose Apply is being prepared (plan rebuilt, run not installed yet). */
const applyStarting = new Set<string>()

export function setWorkspaceSetupApplyStarting(workspaceKey: string, starting: boolean): void {
  if (starting) {
    applyStarting.add(workspaceKey)
  } else {
    applyStarting.delete(workspaceKey)
  }
}

/** From Apply's press on, the draft is what the run writes: no agent plan merges into it any more. */
export function workspaceSetupApplyFrozen(workspaceKey: string): boolean {
  return (
    applyStarting.has(workspaceKey) ||
    (useAppStore.getState().workspaceSetupByWorkspace[workspaceKey]?.apply ?? null) !== null
  )
}
