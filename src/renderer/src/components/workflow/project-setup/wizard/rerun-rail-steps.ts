import { useMemo } from 'react'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { isWrittenRule } from '../../../../../../shared/workflow/workspace-setup-rule-outputs'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import { useSavedRuleFiles } from '../sections/RulesSection'

/**
 * Steps a rerun's rail marks Skipped because the saved setup holds nothing for them: no team docs, no rules (none
 * saved on disk, none in the instructions, none about to be written). `savedRuleFiles` is null while the read runs.
 */
export function rerunSkippedSteps(
  draft: WorkspaceSetupDraft,
  savedRuleFiles: number | null
): WorkspaceSetupStepId[] {
  const skipped: WorkspaceSetupStepId[] = []
  const noRules =
    savedRuleFiles === 0 &&
    !draft.rules.alwaysLines?.length &&
    draft.docs.links.length === 0 &&
    !draft.rules.decisions.some(isWrittenRule)
  if (noRules) {
    skipped.push('rules')
  }
  if (draft.docs.team === null) {
    skipped.push('docs')
  }
  return skipped
}

/**
 * A rerun of a saved setup opens every step on the rail; the steps the saved setup left empty keep the Skipped mark.
 * A rerun that fell back to a fresh setup (no readable saved file) keeps the step-by-step rail.
 */
export function useRerunRail(
  root: WorkspaceSetupRoot,
  rerun: boolean,
  session: Pick<WorkspaceSetupSession, 'draft' | 'settingsBaseline' | 'wizard'>
): { unlocked: boolean; skippedStepIds: readonly WorkspaceSetupStepId[] } {
  const savedRules = useSavedRuleFiles({ root })
  const unlocked = rerun && session.settingsBaseline != null
  const { draft } = session
  const wizardSkipped = session.wizard.skippedStepIds
  const skippedStepIds = useMemo(
    () =>
      unlocked
        ? [...new Set([...wizardSkipped, ...rerunSkippedSteps(draft, savedRules?.length ?? null)])]
        : wizardSkipped,
    [unlocked, wizardSkipped, draft, savedRules]
  )
  return { unlocked, skippedStepIds }
}
