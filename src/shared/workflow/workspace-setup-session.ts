// One workspace's unfinished guided setup or settings change, persisted in Orca's UI state (never in the workspace, D5).
import type { WorkspaceSetupDraft, WorkspaceSetupKind } from './workspace-setup-draft'
import type { WorkspaceSetupProgress } from './workspace-setup-state'
import type { WorkspaceSetupApplyOp } from './workspace-setup-plan-types'

/** D18 Phase 1 rails. Work Source joins before Agent Instructions in Phase 5. */
export const WORKSPACE_SETUP_STEPS: Record<WorkspaceSetupKind, readonly WorkspaceSetupStepId[]> = {
  'multi-repo': [
    'choose-ai',
    'start',
    'repositories',
    'workspace-git',
    'rules',
    'docs',
    'agent-instructions',
    'review-apply'
  ],
  'single-repo': [
    'choose-ai',
    'repository',
    'local-files',
    'rules',
    'docs',
    'agent-instructions',
    'review-apply'
  ]
}

export type WorkspaceSetupStepId =
  | 'choose-ai'
  | 'start'
  | 'repositories'
  | 'repository'
  | 'workspace-git'
  | 'local-files'
  | 'rules'
  | 'docs'
  | 'agent-instructions'
  | 'review-apply'

export const WORKSPACE_SETUP_STEP_LABELS: Record<WorkspaceSetupStepId, string> = {
  'choose-ai': 'Choose AI',
  start: 'Start',
  repositories: 'Repositories',
  repository: 'Repository',
  'workspace-git': 'Workspace Git',
  'local-files': 'Local files',
  rules: 'Rules',
  docs: 'Docs',
  'agent-instructions': 'Agent Instructions',
  'review-apply': 'Review & Apply'
}

/** Steps with Skip step (3.5, 3.7). */
export const OPTIONAL_WORKSPACE_SETUP_STEPS: ReadonlySet<WorkspaceSetupStepId> = new Set(['rules'])

export type WorkspaceSetupApplyTaskKind = 'clone' | 'run' | 'create' | 'modify' | 'register'

export type WorkspaceSetupApplyTaskStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped'

/** A reviewed plan task and its progress. The op is the row's intent: Retry runs exactly it, never a rebuilt plan. */
export type WorkspaceSetupApplyTaskState = {
  id: string
  kind: WorkspaceSetupApplyTaskKind
  label: string
  target: string
  op: WorkspaceSetupApplyOp
  skippable: boolean
  status: WorkspaceSetupApplyTaskStatus
  /** False when the disk already matched at Apply (the row started done); the settings page lists only changed rows. */
  changed?: boolean
  /** Last failure, kept on the row (3.9); `interrupted` when Orca quit mid-task. */
  error: string | null
}

export type WorkspaceSetupApplyRunState = 'running' | 'needs-attention' | 'done'

export type WorkspaceSetupApplyRun = {
  runId: string
  startedAt: number
  /** The root Review used, on its host; every task refuses if the workspace now resolves elsewhere. */
  root: { repoId: string; executionHostId: string; rootPath: string }
  /** Why a run that has no failed row still needs attention (skipped rows, instructions not readable after Apply). */
  attention: { taskId: string | null; message: string } | null
  /** Run in background: the member left the Apply screen (3.9). */
  background: boolean
  state: WorkspaceSetupApplyRunState
  tasks: WorkspaceSetupApplyTaskState[]
}

export const INTERRUPTED_APPLY_ERROR = 'interrupted'

export type WorkspaceSetupSession = {
  schemaVersion: 1
  /** The root the draft was made for; a session for another path (folder relocated) is discarded. */
  rootPath: string
  /** `guided` is the wizard (3), `settings` is the settings page's Apply changes (3.11). */
  mode: 'guided' | 'settings'
  draft: WorkspaceSetupDraft
  wizard: {
    stepId: WorkspaceSetupStepId
    /** Steps the member reached; the rail only opens these. */
    reachedStepIds: WorkspaceSetupStepId[]
    skippedStepIds: WorkspaceSetupStepId[]
  }
  apply: WorkspaceSetupApplyRun | null
  /** D15: an inconclusive scan leaves the type unconfirmed until a Rescan or the member's choice (Review blocks). */
  detection: { status: 'conclusive' | 'inconclusive'; message: string | null }
  /** Draft files under `.workspace/setup/` this session owns beyond the fixed ones (Step 6 records them). */
  draftFiles: string[]
  /**
   * Settings mode (3.11): the draft the edits started from and the signature of the `.workspace/instructions.md` text
   * it was read from. Apply refuses when the file changed since, so an external edit is never silently overwritten.
   */
  settingsBaseline?: WorkspaceSettingsBaseline | null
  /**
   * A guided rerun opened from the settings page with unsaved edits: the settings draft at hand-over. Closing the
   * wizard gives the session back to the settings page with exactly that draft; one owner at a time.
   */
  handover?: { draft: WorkspaceSetupDraft } | null
  /** Text the member typed for the setup chat (the settings page's add-rule field); Step 6 sends it. */
  pendingChatMessages?: string[]
  updatedAt: number
}

export type WorkspaceSettingsBaseline = {
  instructionsSignature: string
  draft: WorkspaceSetupDraft
}

/** The longest text queued for the setup chat; the saved session refuses longer ones. */
export const MAX_SETUP_CHAT_MESSAGE_CHARS = 4000
export const MAX_PENDING_CHAT_MESSAGES = 16

export type WorkspaceSetupSessions = Record<string, WorkspaceSetupSession>

export function createWorkspaceSetupSession(
  rootPath: string,
  draft: WorkspaceSetupDraft,
  mode: WorkspaceSetupSession['mode'] = 'guided',
  now = Date.now()
): WorkspaceSetupSession {
  const first = WORKSPACE_SETUP_STEPS[draft.kind][0]
  return {
    schemaVersion: 1,
    rootPath,
    mode,
    draft,
    wizard: {
      stepId: mode === 'guided' ? first : 'review-apply',
      reachedStepIds: [mode === 'guided' ? first : 'review-apply'],
      skippedStepIds: []
    },
    apply: null,
    detection: { status: 'conclusive', message: null },
    draftFiles: [],
    updatedAt: now
  }
}

/**
 * Step 3's banner contract, derived from the session: a run shows Applying or Needs attention, anything else
 * unfinished is paused at its step. Null when nothing is left (a finished run is removed by the runner).
 */
export function workspaceSetupProgressForSession(
  session: WorkspaceSetupSession | null | undefined,
  stepLabel: (stepId: WorkspaceSetupStepId) => string = (id) => WORKSPACE_SETUP_STEP_LABELS[id]
): WorkspaceSetupProgress | null {
  if (!session) {
    return null
  }
  const run = session.apply
  // A finished run waits only for the member's Done; nothing is left to show.
  if (run?.state === 'done') {
    return null
  }
  if (run) {
    const failed = run.tasks.find((task) => task.status === 'failed')
    if (run.state === 'needs-attention' && failed) {
      return { phase: 'needs-attention', failedTaskId: failed.id, failedTaskLabel: failed.label }
    }
    if (run.state === 'needs-attention') {
      const taskId = run.attention?.taskId ?? null
      return {
        phase: 'needs-attention',
        failedTaskId: taskId ?? run.runId,
        failedTaskLabel: run.attention?.message ?? 'Setup is not complete'
      }
    }
    return {
      phase: 'applying',
      completedTasks: run.tasks.filter((t) => t.status === 'done' || t.status === 'skipped').length,
      totalTasks: run.tasks.length
    }
  }
  if (session.mode === 'settings') {
    return null
  }
  const steps = WORKSPACE_SETUP_STEPS[session.draft.kind]
  const index = Math.max(0, steps.indexOf(session.wizard.stepId))
  return {
    phase: 'paused',
    stepId: session.wizard.stepId,
    stepLabel: stepLabel(session.wizard.stepId),
    stepsLeft: steps.length - index
  }
}

/** On restart a run that was mid-task cannot be resumed silently: its running task fails as interrupted. */
export function interruptWorkspaceSetupRun(run: WorkspaceSetupApplyRun): WorkspaceSetupApplyRun {
  if (run.state !== 'running') {
    return run
  }
  const tasks = run.tasks.map((task) =>
    task.status === 'running'
      ? { ...task, status: 'failed' as const, error: INTERRUPTED_APPLY_ERROR }
      : task
  )
  // A run stopped between tasks has no failed row; mark the next pending one so Needs attention points somewhere.
  if (!tasks.some((task) => task.status === 'failed')) {
    const next = tasks.findIndex((task) => task.status === 'pending')
    if (next !== -1) {
      tasks[next] = { ...tasks[next], status: 'failed', error: INTERRUPTED_APPLY_ERROR }
    }
  }
  // Even with every row finished, the readiness check after the last row never ran: never report success.
  const attention = tasks.some((task) => task.status === 'failed')
    ? run.attention
    : { taskId: null, message: 'Orca quit before setup finished. Apply again to check the result.' }
  return { ...run, background: true, tasks, state: 'needs-attention', attention }
}
