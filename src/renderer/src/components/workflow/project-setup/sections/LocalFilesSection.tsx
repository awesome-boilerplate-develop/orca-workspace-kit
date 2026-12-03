import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { LOCAL_EXCLUDE_FILE } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupSectionProps } from './setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from './setup-section-props'
import { SetupFilePreview } from './SetupFilePreview'

/**
 * 3.4b Local files (single-repo): Orca keeps `.workspace/` and `.personal-docs/` out of the team's Git through the
 * repository's own `info/exclude`, shown at the path the host actually uses. `.gitignore` is not touched.
 */
export function LocalFilesSection({
  context
}: WorkspaceSetupSectionProps<WorkspaceSetupDraft['workspaceGit']>): React.JSX.Element {
  const t = useTranslate()
  const exclude = context.facts?.exclude ?? null
  const task = context.plan?.tasks.find((entry) => entry.id === 'info-exclude') ?? null
  const problems = sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.localFiles)
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {t(
          'workflow.setup.local.lead',
          'This repository belongs to your team. Aurox lists its own folders in a Git exclude file that exists only on this machine, so teammates never see them.'
        )}
      </p>
      {problems.length > 0 ? (
        <ul className="text-xs text-destructive">
          {problems.map((problem) => (
            <li key={problem.message}>{problem.message}</li>
          ))}
        </ul>
      ) : null}
      <SetupFilePreview
        title={exclude?.path ?? LOCAL_EXCLUDE_FILE}
        task={task}
        text={task?.preview ?? null}
        blockOnly
      />
      <p className="text-sm text-muted-foreground">
        {t(
          'workflow.setup.local.gitignoreKept',
          'The repository’s .gitignore is not touched. AGENTS.md is the one tracked file Aurox edits (Agent Instructions).'
        )}
      </p>
    </div>
  )
}
