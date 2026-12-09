import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { draftTeamDocsEntries } from '../../../../../../shared/workflow/workspace-setup-draft-checks'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import type { Translate } from '@/i18n/use-translate'

/** One thing a step sets up; a done step with only some parts set up shows the partial ring on the rail. */
export type RailStepPart = { label: string; setUp: boolean }

export type RailStepParts = Partial<Record<WorkspaceSetupStepId, readonly RailStepPart[]>>

/** Docs always sets up Personal docs, so the step is never skipped as a whole; only Team docs can be. */
export function railStepParts(draft: WorkspaceSetupDraft, t: Translate): RailStepParts {
  return {
    docs: [
      { label: t('workflow.setup.docsStep.personal', 'Personal docs'), setUp: true },
      {
        label: t('workflow.setup.docsStep.team', 'Team knowledge'),
        setUp: draftTeamDocsEntries(draft).length > 0
      }
    ]
  }
}

/** The parts of a step the member finished with only some of them set up, else null. */
export function partiallySetUpParts(
  parts: readonly RailStepPart[] | undefined
): { parts: readonly RailStepPart[]; setUpCount: number } | null {
  const setUpCount = parts?.filter((part) => part.setUp).length ?? 0
  return parts && setUpCount > 0 && setUpCount < parts.length ? { parts, setUpCount } : null
}
