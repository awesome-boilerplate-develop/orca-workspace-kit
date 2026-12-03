import type React from 'react'
import { Undo2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  settingsUndoChanges,
  settingsUndoStepOf,
  type SettingsUndoScope
} from '../../../../../../shared/workflow/workspace-settings-undo'
import { undoSetupScope } from '../engine/workspace-setup-undo'
import type { WorkspaceSetupSectionContext } from './setup-section-props'

/** Update mode only: what the editors need to offer Undo. Absent in a first-time setup, which has nothing saved. */
export type SetupUndoContext = {
  saved: WorkspaceSetupDraft
  run: (scope: SettingsUndoScope, what: string) => void
}

export function setupUndoContext(
  workspaceKey: string,
  saved: WorkspaceSetupDraft | null | undefined
): SetupUndoContext | null {
  return saved
    ? { saved, run: (scope, what) => void undoSetupScope(workspaceKey, scope, what) }
    : null
}

/** How many saved settings of `scope` differ now; 0 when there is nothing to undo or no update mode. */
export function setupUndoCount(
  undo: SetupUndoContext | null | undefined,
  draft: WorkspaceSetupDraft,
  scope: SettingsUndoScope
): number {
  return undo ? settingsUndoChanges(undo.saved, draft, scope).length : 0
}

/** The wizard steps (of `stepIds`) whose saved settings differ now: the rail marks them. */
export function wizardStepsWithChanges(
  undo: SetupUndoContext | null | undefined,
  draft: WorkspaceSetupDraft,
  stepIds: readonly string[]
): Set<string> {
  return new Set(
    undo
      ? stepIds.filter((stepId) => {
          const step = settingsUndoStepOf(stepId)
          return (
            step !== null &&
            settingsUndoChanges(undo.saved, draft, { kind: 'step', step }).length > 0
          )
        })
      : []
  )
}

export function StepUndoButton({
  what,
  onUndo
}: {
  what: string
  onUndo: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      data-setup-undo="step"
      aria-label={t('workflow.setup.undo.ariaLabel', 'Undo changes to {{what}}', { what })}
      onClick={onUndo}
    >
      <Undo2 aria-hidden />
      {t('workflow.setup.undo.step', 'Undo changes')}
    </Button>
  )
}

export function BlockUndoButton({
  what,
  onUndo
}: {
  what: string
  onUndo: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <Button
      type="button"
      size="xs"
      variant="ghost-muted"
      data-setup-undo="block"
      aria-label={t('workflow.setup.undo.ariaLabel', 'Undo changes to {{what}}', { what })}
      onClick={onUndo}
    >
      <Undo2 aria-hidden />
      {t('workflow.setup.undo.block', 'Undo')}
    </Button>
  )
}

export function ChangedTag(): React.JSX.Element {
  const t = useTranslate()
  return (
    <span
      data-setup-changed-tag=""
      className="inline-flex items-center gap-1.5 text-xs text-theme-accent"
    >
      <span aria-hidden className="size-1.5 rounded-full bg-theme-accent" />
      {t('workflow.setup.undo.changed', 'Changed')}
    </span>
  )
}

/** A settings group's header action: the Changed tag and the step's Undo changes, only while the group differs. */
export function GroupUndoAction({
  context,
  scope,
  what
}: {
  context: Pick<WorkspaceSetupSectionContext, 'draft' | 'undo'>
  scope: SettingsUndoScope
  what: string
}): React.JSX.Element | null {
  const count = setupUndoCount(context.undo, context.draft, scope)
  if (count === 0 || !context.undo) {
    return null
  }
  const { run } = context.undo
  return (
    <div className="flex items-center gap-1">
      <ChangedTag />
      <StepUndoButton what={what} onUndo={() => run(scope, what)} />
    </div>
  )
}
