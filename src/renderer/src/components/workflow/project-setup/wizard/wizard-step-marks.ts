import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import { skippedWorkSourceFlow } from '../../../../../../shared/workflow/workspace-setup-work-source'

type StepMarks = { skippedStepId?: WorkspaceSetupStepId; unskippedStepId?: WorkspaceSetupStepId }

/** How Continue marks an optional step: Work Source without a connection counts as skipped; Rules is unmarked here. */
export function continueStepMarks(
  stepId: WorkspaceSetupStepId,
  draft: WorkspaceSetupDraft
): StepMarks {
  return stepId === 'work-source' && draft.workSource === null
    ? { skippedStepId: stepId }
    : { unskippedStepId: stepId }
}

/** What Skip step changes in the draft: the step's own skip flag, or no connection. */
export function skipStepEdit(
  stepId: WorkspaceSetupStepId,
  draft: WorkspaceSetupDraft
): WorkspaceSetupMemberEdit | null {
  if (stepId === 'rules') {
    return { kind: 'rules-skipped', skipped: true }
  }
  return stepId === 'work-source'
    ? { kind: 'work-source', workSource: null, flow: skippedWorkSourceFlow(draft.workSourceFlow) }
    : null
}
