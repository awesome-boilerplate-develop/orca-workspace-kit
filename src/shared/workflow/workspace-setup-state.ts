// Contract between Project Setup (which publishes progress) and the screens that show it (Overview banner, Project Setup mode).

/** An unfinished guided setup. Step 5's wizard and Apply publish it per workspace key; null when none runs. */
export type WorkspaceSetupProgress =
  /** Left mid-wizard: answers kept, nothing written yet (spec 3, "Finish later"). */
  | { phase: 'paused'; stepId: string; stepLabel: string; stepsLeft: number }
  /** Apply runs in the background (spec 3.9, "Run in background"). */
  | { phase: 'applying'; completedTasks: number; totalTasks: number }
  /** Apply stopped on a failed task; finished tasks are kept. `failedTaskId` lets setup reopen on that row. */
  | { phase: 'needs-attention'; failedTaskId: string; failedTaskLabel: string }

/** What reading `.workspace/instructions.md` at the workspace root found. */
export type WorkspaceInstructionsStatus =
  | 'checking'
  /** No file: the only state that may start a guided setup from scratch. */
  | 'missing'
  /** A file exists but does not parse or validate; the member repairs it, setup never overwrites it. */
  | 'invalid'
  /** The host could not be asked (offline, refused, timed out); nothing is known. */
  | 'unavailable'
  | 'ready'

export type WorkspaceSetupKind = 'checking' | 'not-set-up' | 'set-up' | 'invalid' | 'unavailable'

export type WorkspaceSetupState = {
  kind: WorkspaceSetupKind
  progress: WorkspaceSetupProgress | null
}

const KIND_BY_STATUS: Record<WorkspaceInstructionsStatus, WorkspaceSetupKind> = {
  checking: 'checking',
  missing: 'not-set-up',
  invalid: 'invalid',
  unavailable: 'unavailable',
  ready: 'set-up'
}

/** Only a missing file is "not set up"; an unreadable or broken one is never treated as a blank workspace. */
export function resolveWorkspaceSetupState(
  instructions: WorkspaceInstructionsStatus,
  progress: WorkspaceSetupProgress | null
): WorkspaceSetupState {
  return { kind: KIND_BY_STATUS[instructions], progress }
}

/**
 * Whether the editable guided setup (and its Apply) may open. A file Orca cannot read or parse always wins, even over
 * a run in progress, so setup never writes over it; a set-up workspace opens it only when the member asks to rerun.
 */
export function guidedSetupAllowed(state: WorkspaceSetupState, rerunRequested: boolean): boolean {
  switch (state.kind) {
    case 'not-set-up':
      return true
    case 'set-up':
      return state.progress !== null || rerunRequested
    case 'checking':
    case 'invalid':
    case 'unavailable':
      return false
  }
}
