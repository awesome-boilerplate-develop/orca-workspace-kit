import { translate } from '@/i18n/i18n'
import type { PersistedUIState } from '../../../../../shared/orca-profiles/persisted-ui-state-types'
import { sanitizeWorkspaceSetupDraft } from '../../../../../shared/workflow/workspace-setup-draft'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupSessions,
  WorkspaceSetupStepId
} from '../../../../../shared/workflow/workspace-setup-session'
import {
  interruptWorkspaceSetupRun,
  sessionMovedToStep,
  workspaceSetupProgressForSession
} from '../../../../../shared/workflow/workspace-setup-session'
import { normalizeWorkspaceSetupSessions } from '../../../../../shared/workflow/workspace-setup-session-schema'
import { applyMemberDraftEdit } from '../../../../../shared/workflow/workspace-setup-member-edits'
import type { WorkspaceSetupProgress } from '../../../../../shared/workflow/workspace-setup-state'
import type { UISlice, UISliceSet } from './ui-slice-contract'
import { createWorkspaceSetupChatLiveActions } from './ui-slice-workspace-setup-chat-live'
export type {
  WorkspaceSetupChatLive,
  WorkspaceSetupChatRefusal,
  WorkspaceSetupSliceActions,
  WorkspaceSetupTaskLiveProgress
} from './ui-slice-workspace-setup-contract'

type SetupState = Pick<
  UISlice,
  | 'workspaceSetupByWorkspace'
  | 'workspaceSetupProgressByWorkspace'
  | 'workspaceSetupWizardActiveKey'
  | 'workspaceSetupChatLiveByWorkspace'
>

const PERSIST_DEBOUNCE_MS = 300
let pendingPersist: WorkspaceSetupSessions | null = null
let persistTimer: ReturnType<typeof setTimeout> | null = null

function flushSetupPersist(): void {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  if (pendingPersist) {
    const workspaceSetupByWorkspace = pendingPersist
    pendingPersist = null
    window.api.ui.set({ workspaceSetupByWorkspace }).catch(console.error)
  }
}

/** Draft edits arrive per keystroke; run state changes are written at once so a quit cannot lose them. */
function persistSetupSessions(sessions: WorkspaceSetupSessions, immediate: boolean): void {
  pendingPersist = sessions
  if (immediate) {
    flushSetupPersist()
    return
  }
  if (!persistTimer) {
    persistTimer = setTimeout(flushSetupPersist, PERSIST_DEBOUNCE_MS)
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', flushSetupPersist)
}

const STEP_LABELS: Record<WorkspaceSetupStepId, () => string> = {
  'choose-ai': () => translate('workflow.setup.step.chooseAi', 'Choose AI'),
  start: () => translate('workflow.setup.step.start', 'Start'),
  repositories: () => translate('workflow.setup.step.repositories', 'Repositories'),
  repository: () => translate('workflow.setup.step.repository', 'Repository'),
  'workspace-git': () => translate('workflow.setup.step.workspaceGit', 'Workspace Git'),
  'local-files': () => translate('workflow.setup.step.localFiles', 'Local files'),
  rules: () => translate('workflow.setup.step.rules', 'Rules'),
  skills: () => translate('workflow.setup.step.skills', 'Skills & subagents'),
  docs: () => translate('workflow.setup.step.docs', 'Knowledge'),
  'work-source': () => translate('workflow.setup.step.workSource', 'Work Source'),
  'agent-instructions': () =>
    translate('workflow.setup.step.agentInstructions', 'Agent Instructions'),
  'review-apply': () => translate('workflow.setup.step.reviewApply', 'Review & Apply')
}

/** The rail and banner name of a step, translated. */
export function workspaceSetupStepLabel(stepId: WorkspaceSetupStepId): string {
  return STEP_LABELS[stepId]()
}

const stepLabel = workspaceSetupStepLabel

function progressFor(session: WorkspaceSetupSession | undefined): WorkspaceSetupProgress | null {
  return workspaceSetupProgressForSession(session, stepLabel)
}

/** One write path for sessions: the Step 3 banner progress is always derived from the session it shows. */
function withSession(
  state: SetupState,
  workspaceKey: string,
  session: WorkspaceSetupSession | null,
  immediate: boolean
): Partial<SetupState> {
  const workspaceSetupByWorkspace = { ...state.workspaceSetupByWorkspace }
  const workspaceSetupProgressByWorkspace = { ...state.workspaceSetupProgressByWorkspace }
  if (session) {
    workspaceSetupByWorkspace[workspaceKey] = session
  } else {
    delete workspaceSetupByWorkspace[workspaceKey]
  }
  const progress = progressFor(session ?? undefined)
  if (progress) {
    workspaceSetupProgressByWorkspace[workspaceKey] = progress
  } else {
    delete workspaceSetupProgressByWorkspace[workspaceKey]
  }
  persistSetupSessions(workspaceSetupByWorkspace, immediate)
  return { workspaceSetupByWorkspace, workspaceSetupProgressByWorkspace }
}

/**
 * Restart: sessions come back; a run Orca quit during shows Needs attention, never a silent restart (3.9).
 * A sync broadcast keeps this window's sessions: it owns them, and a live run must not read as interrupted.
 */
export function hydrateWorkspaceSetupState(
  ui: PersistedUIState,
  source: string
): Partial<Pick<UISlice, 'workspaceSetupByWorkspace' | 'workspaceSetupProgressByWorkspace'>> {
  if (source === 'sync') {
    return {}
  }
  const saved = normalizeWorkspaceSetupSessions(ui.workspaceSetupByWorkspace)
  const workspaceSetupByWorkspace: WorkspaceSetupSessions = {}
  const workspaceSetupProgressByWorkspace: Record<string, WorkspaceSetupProgress> = {}
  for (const [key, session] of Object.entries(saved)) {
    // A run that finished ready already wrote everything; its draft is not kept past a restart (D5).
    if (session.apply?.state === 'done') {
      continue
    }
    const next = session.apply
      ? { ...session, apply: interruptWorkspaceSetupRun(session.apply) }
      : session
    workspaceSetupByWorkspace[key] = next
    const progress = progressFor(next)
    if (progress) {
      workspaceSetupProgressByWorkspace[key] = progress
    }
  }
  // Write the restart verdicts back (interrupted rows, dropped finished runs, stripped credentials).
  if (Object.keys(saved).length > 0) {
    persistSetupSessions(workspaceSetupByWorkspace, false)
  }
  return { workspaceSetupByWorkspace, workspaceSetupProgressByWorkspace }
}

/** Removed workspaces lose their setup session (and its draft) with their other workflow state. */
export function omitWorkspaceSetupForWorkspaces(
  state: SetupState,
  removedWorkspaceKeys: readonly string[]
): Partial<SetupState> {
  const removed = removedWorkspaceKeys.filter(
    (key) =>
      key in state.workspaceSetupByWorkspace ||
      key in state.workspaceSetupProgressByWorkspace ||
      key in state.workspaceSetupChatLiveByWorkspace
  )
  if (removed.length === 0) {
    return {}
  }
  const workspaceSetupByWorkspace = { ...state.workspaceSetupByWorkspace }
  const workspaceSetupProgressByWorkspace = { ...state.workspaceSetupProgressByWorkspace }
  const workspaceSetupChatLiveByWorkspace = { ...state.workspaceSetupChatLiveByWorkspace }
  for (const key of removed) {
    delete workspaceSetupByWorkspace[key]
    delete workspaceSetupProgressByWorkspace[key]
    delete workspaceSetupChatLiveByWorkspace[key]
  }
  persistSetupSessions(workspaceSetupByWorkspace, true)
  return {
    workspaceSetupByWorkspace,
    workspaceSetupProgressByWorkspace,
    workspaceSetupChatLiveByWorkspace,
    ...(state.workspaceSetupWizardActiveKey && removed.includes(state.workspaceSetupWizardActiveKey)
      ? { workspaceSetupWizardActiveKey: null }
      : {})
  }
}

export function createUiWorkspaceSetupActions(set: UISliceSet): Partial<UISlice> {
  const updateSession = (
    workspaceKey: string,
    update: (session: WorkspaceSetupSession) => WorkspaceSetupSession,
    immediate: boolean
  ): void =>
    set((s) => {
      const current = s.workspaceSetupByWorkspace[workspaceKey]
      if (!current) {
        return s
      }
      return withSession(s, workspaceKey, { ...update(current), updatedAt: Date.now() }, immediate)
    })
  return {
    workspaceSetupByWorkspace: {},
    workspaceSetupProgressByWorkspace: {},
    workspaceSetupWizardActiveKey: null,
    workspaceSetupTaskLiveProgress: {},
    workspaceInstructionsPresenceByWorkspace: {},
    workspaceBoardConnectedByWorkspace: {},
    putWorkspaceSetupSession: (workspaceKey, session) =>
      set((s) =>
        withSession(
          s,
          workspaceKey,
          { ...session, draft: sanitizeWorkspaceSetupDraft(session.draft) },
          true
        )
      ),
    // Credentials are stripped before the debounced save, so a pasted token never reaches the profile.
    updateWorkspaceSetupDraft: (workspaceKey, update) =>
      updateSession(
        workspaceKey,
        (session) => ({ ...session, draft: sanitizeWorkspaceSetupDraft(update(session.draft)) }),
        false
      ),
    editWorkspaceSetupDraft: (workspaceKey, edit) =>
      updateSession(
        workspaceKey,
        (session) => ({
          ...session,
          draft: sanitizeWorkspaceSetupDraft(applyMemberDraftEdit(session.draft, edit))
        }),
        false
      ),
    updateWorkspaceSetupChat: (workspaceKey, update) =>
      updateSession(workspaceKey, (session) => ({ ...session, ...update(session) }), true),
    ...createWorkspaceSetupChatLiveActions(set),
    setWorkspaceSetupDetection: (workspaceKey, detection) =>
      updateSession(workspaceKey, (session) => ({ ...session, detection }), true),
    setWorkspaceSetupWizardStep: (workspaceKey, stepId, options) =>
      updateSession(workspaceKey, (session) => sessionMovedToStep(session, stepId, options), true),
    setWorkspaceSetupWizardActive: (workspaceKey, active) =>
      set((s) => {
        const next = active
          ? workspaceKey
          : s.workspaceSetupWizardActiveKey === workspaceKey
            ? null
            : s.workspaceSetupWizardActiveKey
        return next === s.workspaceSetupWizardActiveKey
          ? s
          : { workspaceSetupWizardActiveKey: next }
      }),
    setWorkspaceSetupApply: (workspaceKey, update) =>
      updateSession(
        workspaceKey,
        (session) => ({ ...session, apply: update(session.apply) }),
        true
      ),
    // Applies only if the stored session is still `expected` (same object): a continuation never touches a session
    // that was cancelled, replaced or restarted while it awaited.
    transitionWorkspaceSetupSession: (workspaceKey, expected, next) => {
      let applied = false
      set((s) => {
        if (s.workspaceSetupByWorkspace[workspaceKey] !== expected) {
          return s
        }
        applied = true
        return withSession(
          s,
          workspaceKey,
          next
            ? { ...next, draft: sanitizeWorkspaceSetupDraft(next.draft), updatedAt: Date.now() }
            : null,
          true
        )
      })
      return applied
    },
    removeWorkspaceSetupSession: (workspaceKey) =>
      set((s) =>
        workspaceKey in s.workspaceSetupByWorkspace ? withSession(s, workspaceKey, null, true) : s
      ),
    setWorkspaceSetupTaskLiveProgress: (workspaceKey, taskId, progress) =>
      set((s) => {
        const tasks = { ...s.workspaceSetupTaskLiveProgress[workspaceKey] }
        if (progress) {
          tasks[taskId] = progress
        } else if (taskId in tasks) {
          delete tasks[taskId]
        } else {
          return s
        }
        return {
          workspaceSetupTaskLiveProgress: {
            ...s.workspaceSetupTaskLiveProgress,
            [workspaceKey]: tasks
          }
        }
      }),
    setWorkspaceInstructionsPresence: (workspaceKey, present) =>
      set((s) => {
        if (s.workspaceInstructionsPresenceByWorkspace[workspaceKey] === present) {
          return s
        }
        const workspaceInstructionsPresenceByWorkspace = {
          ...s.workspaceInstructionsPresenceByWorkspace
        }
        if (present === null) {
          delete workspaceInstructionsPresenceByWorkspace[workspaceKey]
        } else {
          workspaceInstructionsPresenceByWorkspace[workspaceKey] = present
        }
        return { workspaceInstructionsPresenceByWorkspace }
      }),
    setWorkspaceBoardConnected: (workspaceKey, connected) =>
      set((s) =>
        s.workspaceBoardConnectedByWorkspace[workspaceKey] === connected
          ? s
          : {
              workspaceBoardConnectedByWorkspace: {
                ...s.workspaceBoardConnectedByWorkspace,
                [workspaceKey]: connected
              }
            }
      )
  }
}
