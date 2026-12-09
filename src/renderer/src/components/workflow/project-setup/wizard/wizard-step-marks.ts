import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import { emptySkillsDraft } from '../../../../../../shared/workflow/workspace-setup-skills-draft'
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

/** Continue on a skipped optional step turns its skip flag back off. */
export function unskipStepEdit(
  stepId: WorkspaceSetupStepId,
  draft: WorkspaceSetupDraft
): WorkspaceSetupMemberEdit[] {
  if (stepId === 'rules' && draft.rules.skipped) {
    return [{ kind: 'rules-skipped', skipped: false }]
  }
  return stepId === 'skills' && draft.skills?.skipped
    ? [{ kind: 'skills', skills: { ...draft.skills, skipped: false } }]
    : []
}

/** What Skip step changes in the draft: the step's own skip flag, or no connection. */
export function skipStepEdit(
  stepId: WorkspaceSetupStepId,
  draft: WorkspaceSetupDraft
): WorkspaceSetupMemberEdit[] {
  if (stepId === 'rules') {
    return [{ kind: 'rules-skipped', skipped: true }]
  }
  if (stepId === 'skills') {
    return [{ kind: 'skills', skills: { ...(draft.skills ?? emptySkillsDraft()), skipped: true } }]
  }
  return stepId === 'work-source'
    ? [{ kind: 'work-source', workSource: null, flow: skippedWorkSourceFlow(draft.workSourceFlow) }]
    : []
}
