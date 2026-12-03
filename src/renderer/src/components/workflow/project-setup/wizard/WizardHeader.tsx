import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { workspaceSetupStepLabel } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import { StepUndoButton } from '../sections/SetupUndoControls'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'

/** The step's title, and Cancel setup / Finish later (Close on a rerun); hidden while Apply runs. */
export function WizardHeader({
  stepId,
  index,
  total,
  running,
  rerun,
  onCancel,
  onLeave,
  undo
}: {
  stepId: WorkspaceSetupStepId
  index: number
  total: number
  running: boolean
  rerun: boolean
  onCancel: () => void
  onLeave: () => void
  /** Update mode, this step differs from the saved values: its Undo changes. */
  undo: (() => void) | null
}): React.JSX.Element {
  const t = useTranslate()
  const stepLabel = t('workflow.setup.stepAnnounce', 'Step {{index}} of {{total}}, {{title}}', {
    index: index + 1,
    total,
    title: workspaceSetupStepLabel(stepId)
  })
  // Focus stays on the primary button (3.10), so the new step is read from a stable live region, not on first paint.
  const [announced, setAnnounced] = useState('')
  const firstStep = useRef(stepId)
  useEffect(() => {
    if (firstStep.current !== stepId) {
      firstStep.current = stepId
      setAnnounced(stepLabel)
    }
  }, [stepId, stepLabel])
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <p className="text-xs text-muted-foreground">
          {t('workflow.setup.stepOf', 'Project Setup · step {{index}} of {{total}}', {
            index: index + 1,
            total
          })}
        </p>
        <h1 className="truncate text-xl leading-tight font-semibold">
          {workspaceSetupStepLabel(stepId)}
        </h1>
        <div className="sr-only" aria-live="polite" data-setup-step-announce>
          {announced}
        </div>
      </div>
      {running ? null : (
        <div className="flex shrink-0 items-center gap-1">
          {undo ? <StepUndoButton what={workspaceSetupStepLabel(stepId)} onUndo={undo} /> : null}
          {rerun ? null : (
            <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
              {t('workflow.setup.cancel', 'Cancel setup')}
            </Button>
          )}
          <Button type="button" size="sm" variant="ghost" onClick={onLeave}>
            {rerun
              ? t('workflow.setup.close', 'Close')
              : t('workflow.setup.finishLater', 'Finish later')}
          </Button>
        </div>
      )}
    </header>
  )
}
