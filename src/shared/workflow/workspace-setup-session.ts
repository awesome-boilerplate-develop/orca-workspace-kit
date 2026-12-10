// One workspace's unfinished guided setup or settings change, persisted in Orca's UI state (never in the workspace, D5).
import type { WorkspaceScanReport } from './workspace-setup-scan-report'
import type { WorkspaceSetupDraft, WorkspaceSetupKind } from './workspace-setup-draft'
import type { WorkspaceSetupProgress } from './workspace-setup-state'
import type { WorkspaceSetupApplyOp } from './workspace-setup-plan-types'
import type { WorkspaceSetupSkillOutcome } from './workspace-setup-skills-types'
import type { SetupPlanMergeNote } from './workspace-setup-chat-plan'
import type { SetupDraftBaseline, SetupDraftClaim } from './workspace-setup-chat-drafts'
import { createNonSecureContextUuid } from '../identifiers/non-secure-context-uuid'
import { withKnownTeamDocs } from './workspace-setup-rules-team-docs'

/** D18 Phase 1 rails: Docs comes before Rules (its team docs feed the Rules agent), then Work Source. */
export const WORKSPACE_SETUP_STEPS: Record<WorkspaceSetupKind, readonly WorkspaceSetupStepId[]> = {
  'multi-repo': [
    'choose-ai',
    'start',
    'repositories',
    'workspace-git',
    'docs',
    'skills',
    'rules',
    'work-source',
    'agent-instructions',
    'review-apply'
  ],
  'single-repo': [
    'choose-ai',
    'repository',
    'local-files',
    'docs',
    'rules',
    'work-source',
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
  | 'skills'
  | 'docs'
  | 'work-source'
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
  skills: 'Skills & subagents',
  docs: 'Knowledge',
  'work-source': 'Work Source',
  'agent-instructions': 'Agent Instructions',
  'review-apply': 'Review & Apply'
}

/** Steps with Skip step (3.5, 3.7). */
export const OPTIONAL_WORKSPACE_SETUP_STEPS: ReadonlySet<WorkspaceSetupStepId> = new Set([
  'skills',
  'rules',
  'work-source'
])

export type WorkspaceSetupApplyTaskKind =
  | 'clone'
  | 'run'
  | 'create'
  | 'modify'
  | 'delete'
  | 'register'

export type WorkspaceSetupApplyTaskStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped'

/** A reviewed plan task and its progress. The op is the row's intent: Retry runs exactly it, never a rebuilt plan. */
export type WorkspaceSetupApplyTaskState = {
  id: string
  kind: WorkspaceSetupApplyTaskKind
  label: string
  target: string
  op: WorkspaceSetupApplyOp
  skippable: boolean
  /** Rows that must be done before this one runs (see the plan task). */
  needs?: string[]
  status: WorkspaceSetupApplyTaskStatus
  /** Skills & subagents rows (3.6b): what happened to each item, by its key; absent until the row ran. */
  itemResults?: WorkspaceSetupSkillOutcome[]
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
  /**
   * The agent drafts this run used, captured when it started (the merged plans, or the rule plan Rules skipped).
   * Cleanup deletes only these versions: a plan written later is never taken as used. Absent: none.
   */
  consumedDrafts?: SetupDraftClaim[]
}

export const INTERRUPTED_APPLY_ERROR = 'interrupted'

/** Project Setup's agent (3.12, Step 6C): a hidden owned session at the root, kept across restarts until Cancel or Apply. */
export type WorkspaceSetupChat = {
  /** The agent the session runs (a TUI agent id); Change AI relaunches with another. */
  agent: string
  surface: 'chat' | 'terminal'
  /** The owned tab at launch; the live one is found by owner (it follows a chat-to-terminal fallback). */
  tabId: string | null
  /** One id per launch (start, relaunch, Change AI); a draft read made for another launch is not reviewed. */
  launchId: string
  launchedAt: number
  /** The rules prompt was sent, so a Change AI handover repeats it. */
  rulesStarted: boolean
  /** The skills prompt was sent, so a Change AI handover repeats it. */
  skillsStarted?: boolean
  /** The two draft artifacts before the first launch: never the agent's; an unknown entry claims nothing. */
  baseline: SetupDraftBaseline
  /** What the last Review plan did not take as written, for the Start, Repositories and Docs steps. */
  setupPlanNotes: SetupPlanMergeNote[]
  /** Signatures of the plans the member last reviewed, so a rewritten plan reads as new. */
  reviewed: { setupPlan: string | null; rulePlan: string | null; skillPlan?: string | null }
  /** What the member typed on Start before the chat began (3.2); every later prompt for this setup repeats it. */
  description?: string
  /** This launch's member-message marker nonce: only a prompt carrying it folds in the transcript (3.2). */
  promptNonce?: string
  /**
   * Aurox's own prompt (launch, organize, fix) started a turn not yet merged: its new suggestions wait for the member.
   * `after` is the turn-end stamp before it (null for a launch). Absent: the member's words started the turn.
   */
  ownTurn?: { after: number | null } | null
  /** Signature of the team docs this chat was last told about (3.5); a change goes out once with the next turn. */
  teamDocsSent?: string
}

export type WorkspaceSetupSession = {
  schemaVersion: 1
  /** Stable for this setup's life: work that awaited (launch, cleanup) checks it before touching the session. */
  setupId: string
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
    /** The member's own rail toggle for this setup; absent means the rail is open. */
    railCollapsed?: boolean
  }
  apply: WorkspaceSetupApplyRun | null
  /** D15: an inconclusive scan leaves the type unconfirmed until a Rescan or the member's choice (Review blocks). */
  detection: {
    status: 'conclusive' | 'inconclusive'
    message: string | null
    /** What the last scan could not read; absent when it read everything. */
    report?: WorkspaceScanReport | null
    /** The member chose Keep this folder after "more than 20 repositories". */
    capKept?: boolean
  }
  /** Draft files under `.workspace/setup/` this session's agent wrote; cleanup deletes only these (D5). */
  draftFiles: SetupDraftClaim[]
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
  /**
   * The queued batch Orca claimed for sending. Persisted, so after a restart an attempt whose outcome is unknown is
   * never repeated on its own: it waits for the member's Send queued rules or I've pasted it.
   */
  pendingChatSend?: WorkspaceSetupQueuedSend | null
  /**
   * 3.3: Aurox claimed the one automatic "describe the repositories" message of this workspace. Written before the
   * send and never cleared, so no mount, Back, Stop or restart sends a second one.
   */
  repositoriesDescribeClaimed?: boolean
  /** The member's answers to the current rule plan's questions and their send state (D17: kept across restart). */
  ruleAnswers?: WorkspaceSetupChatAnswers | null
  /** The member's answers to the current setup plan's open questions (3.2), kept the same way. */
  setupAnswers?: WorkspaceSetupChatAnswers | null
  /** The member's answers to the current skill plan's questions (3.6b), kept the same way. */
  skillAnswers?: WorkspaceSetupChatAnswers | null
  /** Describe with … text not yet given to a launched agent (3.2): kept for Retry, sign-in and Change AI. */
  pendingDescription?: string | null
  /** The Rules chat's first message typed but not sent, kept the same way until the Rules chat starts. */
  pendingRulesMessage?: string | null
  /** The Skills & subagents chat's first message typed but not sent, kept the same way (3.6b). */
  pendingSkillsMessage?: string | null
  /** The model and reasoning picked in the composer before the chat starts (3.2), for that agent's first launch. */
  pendingLaunchOptions?: { agent: string; options: Record<string, string> } | null
  /** Null until the member starts the setup chat. */
  chat: WorkspaceSetupChat | null
  updatedAt: number
}

export type WorkspaceSetupQueuedSend = {
  /** `setupId` plus the batch's exact messages; another queue is another batch. */
  batchKey: string
  /** Named in a repeat, so the agent does not add the same rules twice. */
  batchId: string
  /**
   * `sending`: claimed (after a restart: outcome unknown). `unconfirmed`: the host could not confirm receipt.
   * `failed`: refused. `manual`: shown to the member to paste into a terminal agent.
   */
  state: 'sending' | 'unconfirmed' | 'failed' | 'manual'
}

export type WorkspaceSetupChatAnswers = {
  /** The plan the questions came from: `setupId:launchId:signature` (rule plan), `setup-plan:` + that (setup plan). */
  key: string
  choices: Record<string, string>
  others: Record<string, string>
  /** `sending` with no send in flight (after a restart) reads as unconfirmed. `manual`: shown for pasting. */
  state: 'draft' | 'sending' | 'sent' | 'unconfirmed' | 'manual'
  /** Batched plans (setup plan): question ids the agent received; the rest stay open and editable. */
  delivered?: string[]
  /** The question ids of the last batch, which `state` describes. */
  batch?: string[]
}

export type WorkspaceSettingsBaseline = {
  instructionsSignature: string
  /** Signature of each saved rule file with rows the draft holds, by folded name; Apply's edit of it is fenced to it. */
  ruleSignatures?: Record<string, string>
  /**
   * Files (`instructions` or a folded rule file name) a stopped run touched: their saved rows are read again from the
   * disk when the edits are re-based, whatever the signatures say.
   */
  touchedFiles?: string[]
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
    setupId: createNonSecureContextUuid(),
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
    chat: null,
    updatedAt: now
  }
}

/** The wizard position after moving to `stepId`: reached steps grow, and the rail choice is kept. */
export function wizardMovedToStep(
  wizard: WorkspaceSetupSession['wizard'],
  stepId: WorkspaceSetupStepId,
  options?: { skippedStepId?: WorkspaceSetupStepId; unskippedStepId?: WorkspaceSetupStepId }
): WorkspaceSetupSession['wizard'] {
  const skipped = new Set(wizard.skippedStepIds)
  if (options?.skippedStepId) {
    skipped.add(options.skippedStepId)
  }
  if (options?.unskippedStepId) {
    skipped.delete(options.unskippedStepId)
  }
  return {
    ...wizard,
    stepId,
    reachedStepIds: wizard.reachedStepIds.includes(stepId)
      ? wizard.reachedStepIds
      : [...wizard.reachedStepIds, stepId],
    skippedStepIds: [...skipped]
  }
}

/** The session after moving to `stepId`; leaving Docs remembers its team docs, so links into one removed later break (3.5). */
export function sessionMovedToStep(
  session: WorkspaceSetupSession,
  stepId: WorkspaceSetupStepId,
  options?: Parameters<typeof wizardMovedToStep>[2]
): WorkspaceSetupSession {
  const leavesDocs = session.wizard.stepId === 'docs' && stepId !== 'docs'
  return {
    ...session,
    draft: leavesDocs ? withKnownTeamDocs(session.draft) : session.draft,
    wizard: wizardMovedToStep(session.wizard, stepId, options)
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
      return {
        phase: 'needs-attention',
        failedTaskId: run.attention?.taskId ?? run.runId,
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
    : {
        taskId: null,
        message: 'Aurox quit before setup finished. Apply again to check the result.'
      }
  return { ...run, background: true, tasks, state: 'needs-attention', attention }
}

export { filesTouchedByRun } from './workspace-setup-run-files'
