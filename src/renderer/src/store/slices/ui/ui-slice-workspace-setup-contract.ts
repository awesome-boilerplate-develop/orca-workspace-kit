import type { WorkspaceSetupDraft } from '../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../shared/workflow/workspace-setup-member-edits'
import type {
  WorkspaceSetupApplyRun,
  WorkspaceSetupSession,
  WorkspaceSetupSessions,
  WorkspaceSetupStepId
} from '../../../../../shared/workflow/workspace-setup-session'

/** Live clone phase of a running Apply task (`git clone --progress`); never persisted. */
export type WorkspaceSetupTaskLiveProgress = { phase: string; percent: number | null }

export type WorkspaceSetupSliceActions = {
  /** Unfinished guided setups and settings changes, by workspace key (the tab's repo id). Persisted in UI state. */
  workspaceSetupByWorkspace: Readonly<WorkspaceSetupSessions>
  /** Transient: the workspace whose guided wizard is on screen (tab label "Setting up"). */
  workspaceSetupWizardActiveKey: string | null
  /** Transient: clone phase per running task, by workspace key then task id. */
  workspaceSetupTaskLiveProgress: Readonly<
    Record<string, Readonly<Record<string, WorkspaceSetupTaskLiveProgress>>>
  >
  /** Transient: whether the root has `.workspace/instructions.md`, by workspace key; absent = not known yet. */
  workspaceInstructionsPresenceByWorkspace: Readonly<Record<string, boolean>>
  /** Creates or replaces the session (the + flow, Run guided setup again, the settings page). */
  putWorkspaceSetupSession: (workspaceKey: string, session: WorkspaceSetupSession) => void
  /**
   * System changes to the draft (scan, detection, a chat plan merge); URLs lose any password or token before the
   * (debounced) save. The member's own changes go through `editWorkspaceSetupDraft` so a later plan keeps them.
   */
  updateWorkspaceSetupDraft: (
    workspaceKey: string,
    update: (draft: WorkspaceSetupDraft) => WorkspaceSetupDraft
  ) => void
  /** A member's edit to a repo row, rule decision, Rules skip or team docs choice, recorded as the member's. */
  editWorkspaceSetupDraft: (workspaceKey: string, edit: WorkspaceSetupMemberEdit) => void
  /** D15: Rescan or the member's explicit type choice confirms (or not) the workspace type. */
  setWorkspaceSetupDetection: (
    workspaceKey: string,
    detection: WorkspaceSetupSession['detection']
  ) => void
  setWorkspaceSetupWizardStep: (
    workspaceKey: string,
    stepId: WorkspaceSetupStepId,
    options?: { skippedStepId?: WorkspaceSetupStepId; unskippedStepId?: WorkspaceSetupStepId }
  ) => void
  setWorkspaceSetupWizardActive: (workspaceKey: string, active: boolean) => void
  /** The Apply runner's write path; prefer the runner's functions over calling this directly. */
  setWorkspaceSetupApply: (
    workspaceKey: string,
    update: (run: WorkspaceSetupApplyRun | null) => WorkspaceSetupApplyRun | null
  ) => void
  /** Compare-and-set: replaces (or with null removes) the session only if it is still `expected`; true if applied. */
  transitionWorkspaceSetupSession: (
    workspaceKey: string,
    expected: WorkspaceSetupSession,
    next: WorkspaceSetupSession | null
  ) => boolean
  /** Drops the session and its draft (Cancel, or after Apply). Files are the caller's job. */
  removeWorkspaceSetupSession: (workspaceKey: string) => void
  setWorkspaceSetupTaskLiveProgress: (
    workspaceKey: string,
    taskId: string,
    progress: WorkspaceSetupTaskLiveProgress | null
  ) => void
  setWorkspaceInstructionsPresence: (workspaceKey: string, present: boolean | null) => void
}
