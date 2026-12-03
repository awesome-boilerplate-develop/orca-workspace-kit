import { workspaceSetupStepLabel } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { settingsUndoStepOf } from '../../../../../../shared/workflow/workspace-settings-undo'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import {
  setupUndoContext,
  setupUndoCount,
  wizardStepsWithChanges,
  type SetupUndoContext
} from '../sections/SetupUndoControls'

/**
 * Update mode (3.11), a rerun of a saved setup whose baseline is the saved draft: what the editors need to offer
 * Undo, the current step's Undo changes (null when it matches the saved values) and the rail's changed steps.
 */
export function wizardUndo(
  workspaceKey: string,
  rerun: boolean,
  session: Pick<WorkspaceSetupSession, 'settingsBaseline'> & { draft: WorkspaceSetupDraft },
  stepId: WorkspaceSetupStepId,
  steps: readonly WorkspaceSetupStepId[]
): { undo: SetupUndoContext | null; undoStep: (() => void) | null; changedStepIds: Set<string> } {
  const undo = rerun ? setupUndoContext(workspaceKey, session.settingsBaseline?.draft) : null
  const step = settingsUndoStepOf(stepId)
  const scope = step ? ({ kind: 'step', step } as const) : null
  return {
    undo,
    undoStep:
      undo && scope && setupUndoCount(undo, session.draft, scope) > 0
        ? () => undo.run(scope, workspaceSetupStepLabel(stepId))
        : null,
    changedStepIds: wizardStepsWithChanges(undo, session.draft, steps)
  }
}
