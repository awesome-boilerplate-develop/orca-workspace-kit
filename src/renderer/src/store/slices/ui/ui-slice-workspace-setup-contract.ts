import type { WorkspaceSetupDraft } from '../../../../../shared/workflow/workspace-setup-draft'
import type { SetupChatDraftRead } from '../../../../../shared/workflow/workspace-setup-chat-drafts'
import type { RulePlan } from '../../../../../shared/workspace-kit/rule-plan-schema'
import type { SkillPlan } from '../../../../../shared/workspace-kit/skill-plan-schema'
import type { SetupPlan } from '../../../../../shared/workspace-kit/setup-plan-schema'
import type { WorkspaceSetupPathState } from '../../../../../shared/workflow/workspace-setup-host-ops'
import type { OwnedAgentSessionRefusal } from '@/lib/agent-session/owned/owned-agent-session'
import type { WorkspaceSetupMemberEdit } from '../../../../../shared/workflow/workspace-setup-member-edits'
import type {
  WorkspaceSetupApplyRun,
  WorkspaceSetupChat,
  WorkspaceSetupSession,
  WorkspaceSetupSessions,
  WorkspaceSetupStepId
} from '../../../../../shared/workflow/workspace-setup-session'

/** Live clone phase of a running Apply task (`git clone --progress`); never persisted. */
export type WorkspaceSetupTaskLiveProgress = { phase: string; percent: number | null }

/**
 * Why the setup chat did not start, change agent, take a message or stop. `unsupported-host`: a paired server owns
 * the workspace (Phase 1 cannot hide a session there); `no-agent`: Choose AI has no usable agent; `no-session`: send
 * found no live session; `not-signed-in` / `launch-failed`: the host refused the chat's start (Start again after
 * signing in); `nothing-to-fix`: Ask … to fix on a draft without problems; `send-refused`: the session would not take the message; `unconfirmed`: Cancel could not
 * prove the agent stopped.
 */
export type WorkspaceSetupChatRefusal = {
  action: 'start' | 'change-ai' | 'send' | 'stop'
  reason:
    | OwnedAgentSessionRefusal
    | 'no-agent'
    | 'no-root'
    | 'no-session'
    | 'not-signed-in'
    | 'launch-failed'
    | 'nothing-to-fix'
    | 'empty-message'
    | 'send-refused'
    | 'unconfirmed'
    /** A terminal agent: Orca never types into it during setup, so `undelivered` is shown for the member to paste. */
    | 'manual-delivery'
    /** Answers were for a plan revision the agent has since rewritten (or another launch's): nothing was sent. */
    | 'plan-changed'
  message?: string
  undelivered?: string
  /** What the pasted text completes: the settings page's queued batch, or a rule plan's answers. */
  manualFor?: { kind: 'queue'; batchKey: string } | { kind: 'answers'; key: string }
}

export type WorkspaceSetupRepoSnapshot = Pick<WorkspaceSetupDraft, 'repos' | 'pendingCloneUrls'>

/** Transient view of a workspace's setup chat: Orca's last read of each draft and the last refusal. */
export type WorkspaceSetupChatLive = {
  drafts: {
    'setup-plan'?: SetupChatDraftRead<SetupPlan>
    'rule-plan'?: SetupChatDraftRead<RulePlan>
    'skill-plan'?: SetupChatDraftRead<SkillPlan>
  }
  refusal: WorkspaceSetupChatRefusal | null
  /** Rows the last merged rule plan added or moved, for the Rules pane to point out briefly. */
  ruleHighlights?: { ids: string[]; at: number } | null
  /** Skills & subagents rows the last merged skill plan moved (3.6b), by item key. */
  skillHighlights?: { ids: string[]; at: number } | null
  /** Repository rows the agent's last merged setup plan changed (3.3), by folder path, until its next reply. */
  repoHighlights?: { ids: string[]; at: number } | null
  /** The Repositories chip's turn (3.3): `after` is the turn-end stamp before it, so the describing strip ends with it. */
  repoDescribe?: { after: number | null } | null
  /** Repositories step Undo: the rows before each plan change, the member's or the agent's, newest last. */
  repoUndo?: WorkspaceSetupRepoSnapshot[]
  /** The host's answer for the Docs draft's team docs folders (3.5), from the last plan read; absent until one. */
  teamDocsPaths?: Readonly<Record<string, WorkspaceSetupPathState>> | null
}

export type WorkspaceSetupSliceActions = {
  /** Unfinished guided setups and settings changes, by workspace key (the tab's repo id). Persisted in UI state. */
  workspaceSetupByWorkspace: Readonly<WorkspaceSetupSessions>
  /** Transient: the workspace whose guided wizard is on screen (tab label "Setting up"). */
  workspaceSetupWizardActiveKey: string | null
  /** Transient: clone phase per running task, by workspace key then task id. */
  workspaceSetupTaskLiveProgress: Readonly<
    Record<string, Readonly<Record<string, WorkspaceSetupTaskLiveProgress>>>
  >
  /** Transient: the setup chat's draft reads and refusal, by workspace key (Step 6C). */
  workspaceSetupChatLiveByWorkspace: Readonly<Record<string, WorkspaceSetupChatLive>>
  /** Transient: whether the root has `.workspace/instructions.md`, by workspace key; absent = not known yet. */
  workspaceInstructionsPresenceByWorkspace: Readonly<Record<string, boolean>>
  /** Transient: whether the workspace's instructions name a work source (shows Board in the menu), by workspace key. */
  workspaceBoardConnectedByWorkspace: Readonly<Record<string, boolean>>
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
  /** The persisted chat record and the agent's draft files, saved at once (restart keeps the session). */
  updateWorkspaceSetupChat: (
    workspaceKey: string,
    update: (current: Pick<WorkspaceSetupSession, 'chat' | 'draftFiles'>) => {
      chat: WorkspaceSetupChat | null
      draftFiles: WorkspaceSetupSession['draftFiles']
    }
  ) => void
  /** Null clears the workspace's live chat view (Cancel, Apply). */
  setWorkspaceSetupChatLive: (
    workspaceKey: string,
    update: (current: WorkspaceSetupChatLive) => WorkspaceSetupChatLive | null
  ) => void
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
  setWorkspaceBoardConnected: (workspaceKey: string, connected: boolean) => void
}
