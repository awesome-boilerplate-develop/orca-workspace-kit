import type { Translate } from '@/i18n/use-translate'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { includedDraftRepos } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import { skillsConfigParts } from '../../../../../../shared/workflow/workspace-setup-skills-draft'
import { actionCounts } from './skills-view-model'

/** The Review & Apply line of the Skills & subagents step (3.9): what Apply links and copies, or that it is skipped. */
export function skillsReviewText(
  draft: WorkspaceSetupDraft,
  skipped: readonly WorkspaceSetupStepId[],
  t: Translate
): string {
  const skills = draft.skills
  if (!skills || skipped.includes('skills') || skills.skipped) {
    return t(
      'workflow.setup.review.skillsNone',
      'No skills or subagents linked or copied — skipped'
    )
  }
  const included = new Set(includedDraftRepos(draft).map((repo) => repo.path))
  const { skills: config, prefixByRepo } = skillsConfigParts(draft.kind, skills, included)
  if (!config) {
    return t('workflow.setup.review.skillsNothing', 'Nothing to link or copy')
  }
  const counts = actionCounts(skills)
  const prefixes = [...new Set(Object.values(prefixByRepo))]
  return [
    t('workflow.setup.review.skillsLinks', '{{count}} links as {{prefixes}}', {
      count: config.linked.length,
      prefixes: prefixes.map((prefix) => `${prefix}-*`).join(', '),
      defaultValue_one: '{{count}} link as {{prefixes}}'
    }),
    t('workflow.setup.review.skillsCopies', '{{count}} copies in the root', {
      count: config.copied.length,
      defaultValue_one: '{{count}} copy in the root'
    }),
    ...(counts.leave > 0
      ? [t('workflow.setup.review.skillsLeft', '{{count}} left as is', { count: counts.leave })]
      : [])
  ].join(', ')
}
