import { useEffect, useRef, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { isDeepEqual } from '../../../../../../shared/workflow/canonical-deep-equal'
import { pastedCloneEdits } from '../../../../../../shared/workflow/workspace-setup-clone-paste'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupPlanProblem } from '../../../../../../shared/workflow/workspace-setup-plan'
import { workspaceSetupPlanSignature } from '../../../../../../shared/workflow/workspace-setup-plan'
import type { WorkspaceSettingsBaseline } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupPlanState } from '../engine/use-workspace-setup-plan'
import { startWorkspaceSetupApply } from '../engine/workspace-setup-apply-runner'
import { isWorkspaceSetupViewOnScreen } from '../engine/workspace-setup-apply-state'
import { editWorkspaceSettings } from '../engine/workspace-settings-session'
import { useQueuedStepAction } from '../wizard/use-queued-step-action'

export type SettingsApplyAlert = { text: string; details: readonly string[] }

/**
 * Apply changes (3.11): the 5A runner on the plan shown, which runs only its changed rows. D19: the button is never
 * disabled; a press while the host is read waits for it, and anything in the way is said at the top of the page.
 */
export function useSettingsApply(args: {
  workspaceKey: string
  seed: WorkspaceSettingsBaseline
  draft: WorkspaceSetupDraft
  plan: WorkspaceSetupPlanState
  problems: readonly WorkspaceSetupPlanProblem[]
  /** `.workspace/instructions.md` changed on disk since the edits started. */
  externalChange: boolean
  owner: string
  shown: boolean
  onExternalChange: () => void
}): {
  apply: () => void
  busy: boolean
  alert: SettingsApplyAlert | null
  attempt: number
  showErrors: boolean
} {
  const t = useTranslate()
  const { workspaceKey: key, seed, draft, plan, problems, owner } = args
  const [alert, setAlert] = useState<SettingsApplyAlert | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [showErrors, setShowErrors] = useState(false)
  const [starting, setStarting] = useState(false)
  const { queued, ready, queue, cancel } = useQueuedStepAction(plan.status)
  const refuse = (text: string, details: readonly string[] = []): void => {
    setAlert({ text, details })
    setAttempt((value) => value + 1)
  }
  const apply = async (shownSignature?: string | null): Promise<void> => {
    if (shownSignature === undefined && plan.status === 'pending') {
      // Only a plan built for these very answers was on screen; otherwise the bar said "Checking…".
      queue({
        action: 'apply',
        stepId: 'review-apply',
        shownSignature:
          plan.plan && isDeepEqual(plan.forDraft, draft)
            ? workspaceSetupPlanSignature(plan.plan)
            : null
      })
      return
    }
    // The external-change notice at the top says why; the press moves focus there instead of a second alert.
    const noticeExternalChange = (): void => {
      setAlert(null)
      args.onExternalChange()
    }
    if (args.externalChange) {
      noticeExternalChange()
      return
    }
    // Pasted clone URLs are part of the answer: the valid lines become rows to check first; rejected lines stay.
    const pasted = pastedCloneEdits(draft)
    if (pasted.some((edit) => edit.kind === 'add-repo')) {
      pasted.forEach((edit) => editWorkspaceSettings(key, seed, edit))
      refuse(
        t(
          'workflow.setup.settings.pastedAdded',
          'The pasted clone URLs were added as repositories. Check them, then Apply changes.'
        )
      )
      return
    }
    if (plan.status === 'error') {
      refuse(
        t('workflow.setup.readFailed', 'Aurox could not read this workspace: {{error}}', {
          error: plan.error ?? ''
        })
      )
      return
    }
    if (problems.length > 0 || !plan.plan) {
      setShowErrors(true)
      refuse(
        t('workflow.setup.gate.problems', 'Fix these before applying:'),
        problems.map((problem) => problem.message)
      )
      return
    }
    const stale = t(
      'workflow.setup.settings.changedSinceShown',
      'Something on disk changed since this page read it. Check the settings and what Apply changes writes, then apply again.'
    )
    const reviewed = workspaceSetupPlanSignature(plan.plan)
    if (shownSignature === null) {
      refuse(
        t(
          'workflow.setup.settings.stillChecking',
          'Aurox was still checking what your latest change writes. Check the list in the bar, then Apply changes again.'
        )
      )
      return
    }
    if (shownSignature !== undefined && shownSignature !== reviewed) {
      refuse(stale)
      return
    }
    setStarting(true)
    setAlert(null)
    const result = await startWorkspaceSetupApply(key, {
      foreground: () => isWorkspaceSetupViewOnScreen(owner),
      owner,
      reviewedSignature: reviewed
    })
    setStarting(false)
    if (result.ok) {
      setShowErrors(false)
      return
    }
    if ('problems' in result) {
      setShowErrors(true)
      refuse(
        t('workflow.setup.applyFailed', 'Apply could not start:'),
        result.problems.map((problem) => problem.message)
      )
      return
    }
    if (result.externalChange) {
      noticeExternalChange()
      return
    }
    refuse(result.stale ? stale : result.message)
    if (result.stale) {
      plan.reload()
    }
  }
  const latest = useRef(apply)
  useEffect(() => {
    latest.current = apply
  })
  // A press held while the host was read runs once the read ends, only while this page is in front.
  const { shown } = args
  useEffect(() => {
    if (!ready) {
      return
    }
    cancel()
    if (shown) {
      void latest.current(ready.action === 'apply' ? ready.shownSignature : null)
    }
  }, [ready, shown, cancel])
  return {
    apply: () => void apply(),
    busy: starting || queued !== null,
    alert,
    attempt,
    showErrors
  }
}
