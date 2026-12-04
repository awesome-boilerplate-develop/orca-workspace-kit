import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { isDeepEqual } from '../../../../../../shared/workflow/canonical-deep-equal'
import { normalizeRuntimePathForComparison } from '../../../../../../shared/file-access/cross-platform-path'
import {
  workspaceSettingsChanges,
  type WorkspaceSettingsChange
} from '../../../../../../shared/workflow/workspace-settings-changes'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import type {
  WorkspaceSettingsBaseline,
  WorkspaceSetupApplyRun,
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import {
  useWorkspaceSetupPlan,
  type WorkspaceSetupPlanState
} from '../engine/use-workspace-setup-plan'
import { openGuidedSetupFromSettings } from '../engine/workspace-settings-handover'
import { readWorkspaceSettingsSeed, settingsBaselineHolds } from '../engine/workspace-settings-seed'
import {
  returnToWorkspaceSettings,
  discardWorkspaceSettings,
  editWorkspaceSettings,
  reloadWorkspaceSettings,
  restoreWorkspaceSettings
} from '../engine/workspace-settings-session'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import {
  useWorkspaceSetupAgents,
  type WorkspaceSetupAgents
} from '../sections/use-workspace-setup-agents'
import { workspaceSetupProblems } from '../wizard/wizard-step-gate'
import { useRunViewOwnership } from '../wizard/use-run-view-ownership'
import type { SettingsApplyBarState } from './SettingsApplyBar'
import { settingsBarState } from './settings-bar-state'
import { useSettingsRunDone } from './use-settings-run-done'
import { useSettingsApply, type SettingsApplyAlert } from './use-settings-apply'

const CONCLUSIVE: WorkspaceSetupSession['detection'] = { status: 'conclusive', message: null }

export type SettingsReloadState =
  | { kind: 'idle' }
  | {
      kind: 'conflicts'
      conflicts: WorkspaceSettingsChange[]
      /** What the list was computed from; a choice applies only while both are unchanged. */
      draft: WorkspaceSetupSession['draft']
      instructionsSignature: string
    }
  | { kind: 'incompatible' }

function useSettingsSession(workspaceKey: string, rootPath: string): WorkspaceSetupSession | null {
  const session = useAppStore((s) => s.workspaceSetupByWorkspace[workspaceKey] ?? null)
  return session?.mode === 'settings' &&
    normalizeRuntimePathForComparison(session.rootPath) ===
      normalizeRuntimePathForComparison(rootPath)
    ? session
    : null
}

export type SettingsModel = {
  session: WorkspaceSetupSession | null
  /** The run on screen, listing only the rows that write. */
  run: WorkspaceSetupApplyRun | null
  draft: WorkspaceSetupSession['draft']
  plan: WorkspaceSetupPlanState
  agents: WorkspaceSetupAgents
  problems: ReturnType<typeof workspaceSetupProblems>
  /** What differs from the saved settings; the bar counts it and the tabs mark where it is. */
  changes: WorkspaceSettingsChange[]
  showErrors: boolean
  alert: SettingsApplyAlert | null
  attempt: number
  owner: string
  externalChange: boolean
  /** Bumped when a press was refused for the outside edit: the notice takes focus. */
  externalAttempt: number
  reloadState: SettingsReloadState
  bar: SettingsApplyBarState
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onReload: (prefer?: 'mine' | 'theirs') => void
  onDiscard: () => void
  onApply: () => void
  onBackToEditing: () => void
  /** Resolves true once the wizard has the session. */
  openWizard: (stepId: WorkspaceSetupStepId, chatMessage?: string) => Promise<boolean>
}

/**
 * The editable settings (3.11) over one draft: the saved file until the first edit, then the `settings` session.
 * Every action the page offers, and the bottom bar's state; the components only render it.
 */
export function useSettingsModel({
  view,
  root,
  seed,
  shown,
  onSeedRead,
  onOpenGuidedSetup
}: {
  view: WorkflowWorkspaceView
  root: WorkspaceSetupRoot
  /** The file as read last; its signature differs from the session's baseline after an outside edit. */
  seed: WorkspaceSettingsBaseline
  shown: boolean
  /** A fresh read made here (after Apply, Reload), handed to the page's seed. */
  onSeedRead: (seed: WorkspaceSettingsBaseline) => void
  onOpenGuidedSetup: () => void
}): SettingsModel {
  const t = useTranslate()
  const key = view.root.key
  const session = useSettingsSession(key, root.rootPath)
  const fullRun = session?.apply ?? null
  const baseline = session?.settingsBaseline ?? seed
  const draft = session?.draft ?? seed.draft
  const detection = session?.detection ?? CONCLUSIVE
  // With no session the plan is scoped to nothing: the saved settings, nothing to write.
  const planInput = useMemo(
    () => ({ draft, detection, mode: 'settings' as const, settingsBaseline: baseline }),
    [draft, detection, baseline]
  )
  const plan = useWorkspaceSetupPlan(key, root, planInput, {
    enabled: fullRun === null,
    recordClaudeFacts: false
  })
  const agents = useWorkspaceSetupAgents(root, shown && fullRun === null)
  const owner = useRunViewOwnership(key, shown)
  const changes = useMemo(
    () => (session ? workspaceSettingsChanges(baseline.draft, draft) : []),
    [session, baseline, draft]
  )
  // The saved Setup AI may be gone from this host; it only blocks Apply when the member picks another one.
  const agentChanged = changes.some((change) => change.kind === 'agent')
  const problems = useMemo(
    () =>
      workspaceSetupProblems(
        { draft, settingsBaseline: baseline },
        plan,
        agentChanged ? agents.agents : null
      ),
    [draft, baseline, plan, agentChanged, agents.agents]
  )
  const [externalAttempt, setExternalAttempt] = useState(0)
  const [reloadState, setReloadState] = useState<SettingsReloadState>({ kind: 'idle' })
  const facts = plan.status === 'current' ? plan.facts : null
  const externalChange =
    session !== null &&
    fullRun === null &&
    (seed.instructionsSignature !== baseline.instructionsSignature ||
      (facts !== null && !settingsBaselineHolds(baseline, facts)))
  const reread = async (): Promise<WorkspaceSettingsBaseline | null> => {
    const fresh = await readWorkspaceSettingsSeed(root).catch(() => null)
    if (fresh) {
      onSeedRead(fresh)
    }
    return fresh
  }
  // A refusal re-reads the file: the notice follows what is on disk, so a reverted file clears it again.
  const noticeExternal = (): void => {
    void reread()
    setExternalAttempt((value) => value + 1)
  }
  const applying = useSettingsApply({
    workspaceKey: key,
    seed,
    draft,
    plan,
    problems,
    externalChange,
    owner,
    shown,
    onExternalChange: noticeExternal
  })
  const runState = fullRun?.state ?? null
  const doneRead = useSettingsRunDone({ runState, shown, key, root, view, onSeedRead })
  const onReload = (prefer?: 'mine' | 'theirs'): void => {
    const shownConflicts = reloadState.kind === 'conflicts' ? reloadState : null
    void reread().then((fresh) => {
      if (!fresh) {
        toast.error(
          t('workflow.setup.settings.reloadFailed', 'Aurox could not read the settings file.')
        )
        return
      }
      const result = reloadWorkspaceSettings(
        key,
        fresh,
        prefer && shownConflicts
          ? {
              prefer,
              draft: shownConflicts.draft,
              instructionsSignature: shownConflicts.instructionsSignature
            }
          : undefined
      )
      setReloadState(
        result.kind === 'conflicts' && session
          ? {
              kind: 'conflicts',
              conflicts: result.conflicts,
              draft: session.draft,
              instructionsSignature: fresh.instructionsSignature
            }
          : result.kind === 'incompatible'
            ? { kind: 'incompatible' }
            : { kind: 'idle' }
      )
      if (result.kind === 'reloaded') {
        plan.reload()
      }
    })
  }
  const onDiscard = (): void => {
    const count = changes.length
    const discarded = discardWorkspaceSettings(key)
    if (!discarded) {
      return
    }
    setReloadState({ kind: 'idle' })
    toast(
      t('workflow.setup.settings.discarded', 'Discarded {{count}} changes', {
        count,
        defaultValue_one: 'Discarded {{count}} change'
      }),
      {
        action: {
          label: t('workflow.setup.settings.undo', 'Undo'),
          onClick: () =>
            void restoreWorkspaceSettings(key, discarded).then((restored) => {
              if (!restored) {
                toast.info(
                  t(
                    'workflow.setup.settings.undoGone',
                    'Undo is no longer available: the settings changed since.'
                  )
                )
              }
            })
        }
      }
    )
  }
  const openWizard = (stepId: WorkspaceSetupStepId, chatMessage?: string): Promise<boolean> =>
    openGuidedSetupFromSettings(key, stepId, chatMessage).then((result) => {
      if (result.ok) {
        onOpenGuidedSetup()
      } else if (result.reason === 'external') {
        noticeExternal()
      } else {
        toast.error(result.message)
      }
      return result.ok
    })
  const run = fullRun
    ? { ...fullRun, tasks: fullRun.tasks.filter((task) => task.changed !== false) }
    : null
  const bar = settingsBarState({
    key,
    run,
    hasSession: session !== null && changes.length > 0,
    changeCount: changes.length,
    hostBlocked: problems.some((problem) => problem.field === 'host'),
    writes:
      plan.plan && isDeepEqual(plan.forDraft, draft)
        ? plan.plan.tasks.filter((task) => task.changed).map((task) => task.label)
        : null,
    busy: applying.busy,
    rereadFailed: doneRead.failed,
    onRereadRetry: doneRead.retry
  })
  return {
    session,
    run,
    draft,
    plan,
    agents,
    problems,
    changes,
    showErrors: applying.showErrors,
    alert: applying.alert,
    attempt: applying.attempt,
    owner,
    externalChange,
    externalAttempt,
    reloadState,
    bar,
    onEdit: (edit) => editWorkspaceSettings(key, seed, edit),
    onReload,
    onDiscard,
    onApply: applying.apply,
    onBackToEditing: () => void returnToWorkspaceSettings(key).then(() => void reread()),
    openWizard
  }
}
